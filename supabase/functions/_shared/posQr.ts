import {
  authUser,
  corsHeaders,
  dbErrorResponse,
  json,
  readJson,
  razorpayConfig,
  type Deps,
} from './handlers.ts';
import { RazorpayApiError, type RazorpayQr, type RazorpayPayment } from './razorpay.ts';
type Client = ReturnType<NonNullable<Deps['qr']>>;

async function rpc(deps: Deps, fn: string, args: Record<string, unknown>) {
  const result = await deps.rpc(fn, args);
  if (result.error) throw result.error;
  return result.data;
}
export function validQr(q: RazorpayQr, view: any) {
  const image = new URL(q.image_url);
  if (
    !/^qr_[A-Za-z0-9]+$/.test(q.id) ||
    q.type !== 'upi_qr' ||
    q.usage !== 'single_use' ||
    q.fixed_amount !== true ||
    q.payment_amount !== Number(view.total_paise) ||
    q.notes?.pos_order_id !== view.order_id ||
    image.protocol !== 'https:' ||
    !(
      image.hostname === 'rzp.io' ||
      image.hostname === 'razorpay.com' ||
      image.hostname.endsWith('.razorpay.com')
    ) ||
    !Number.isFinite(q.close_by)
  )
    throw Error('Razorpay returned a QR that does not match this bill.');
}
async function attach(deps: Deps, q: RazorpayQr, view: any) {
  validQr(q, view);
  return rpc(deps, 'pos_qr_attach', {
    p_order: view.order_id,
    p_qr: q.id,
    p_image: q.image_url,
    p_close_by: new Date(q.close_by * 1000).toISOString(),
  });
}
// A POST may have succeeded even if its response was lost. Recover by the immutable
// bill note, never blindly issue a second chargeable QR after a timeout.
async function recover(client: Client, deps: Deps, view: any) {
  const from = Math.floor(new Date(view.created_at).getTime() / 1000) - 60;
  for (let skip = 0; skip < 1000; skip += 100) {
    const page = await client.list(from, skip);
    const found = page.items.filter((q) => q.notes?.pos_order_id === view.order_id);
    if (found.length > 1)
      throw Error('Multiple provider QRs require reconciliation. Contact the owner.');
    if (found[0]) return attach(deps, found[0], view);
    if (page.items.length < 100) return view;
  }
  throw Error('Provider QR lookup is busy. Check again; do not collect a second payment.');
}
async function capture(deps: Deps, view: any, p: RazorpayPayment) {
  if (p.status !== 'captured' || p.method !== 'upi') return view;
  return rpc(deps, 'pos_qr_capture', {
    p_qr: view.qr_id,
    p_payment: p.id,
    p_amount: p.amount,
    p_currency: p.currency,
    p_provider_order: p.order_id ?? null,
  });
}
async function check(client: Client, deps: Deps, view: any) {
  const actor = view.actor;
  if (!view.qr_id) view = await recover(client, deps, view);
  if (!view.qr_id) return view;
  const q = await client.fetch(view.qr_id);
  if (q.id !== view.qr_id) throw Error('Provider QR identity mismatch');
  validQr(q, view);
  const payments = await client.payments(q.id);
  for (const p of payments.items) view = await capture(deps, view, p);
  if (payments.items.some((p) => ['created', 'authorized'].includes(p.status)))
    return {
      ...view,
      issue: 'A payment is still processing. Wait for confirmation before collecting money again.',
    };
  if (q.status === 'closed' && q.payments_count_received && view.payment_status !== 'paid')
    return {
      ...view,
      issue:
        'Razorpay reports a received payment. Waiting for its verified payment details; do not collect again.',
    };
  if (q.status === 'closed' && view.payment_status !== 'paid' && !view.issue) {
    view = await rpc(deps, 'pos_qr_cancel', {
      p_actor: actor,
      p_key: view.key,
      p_reason: 'Provider QR closed without captured payment',
    });
  }
  return view;
}
export async function handlePosQr(req: Request, deps: Deps): Promise<Response> {
  const cors = corsHeaders(req, deps.env);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' }, cors);
  const actor = await authUser(req, deps);
  if (!actor) return json(401, { error: 'Sign in as cashier to receive QR payments.' }, cors);
  const cfg = razorpayConfig(deps.env);
  let body: any;
  try {
    body = await readJson(req);
  } catch {
    return json(400, { error: 'Invalid payment request' }, cors);
  }
  if (
    !body ||
    !['create', 'status', 'cancel'].includes(body.action) ||
    typeof body.key !== 'string' ||
    body.key.length < 8 ||
    body.key.length > 100
  )
    return json(400, { error: 'Invalid QR action or bill key' }, cors);
  let view: any;
  try {
    // A request that never created a provider QR can be safely closed even when
    // merchant setup is missing. Existing live QRs still require provider checks.
    if (body.action === 'cancel') {
      view = await rpc(deps, 'pos_qr_resolve_cancel', { p_actor: actor, p_key: body.key });
      if (view.payment_status === 'paid' || view.status === 'cancelled')
        return json(200, view, cors);
    }
    if ('error' in cfg || !deps.qr)
      return json(
        503,
        { error: 'error' in cfg ? cfg.error : 'QR payments are not configured.' },
        cors,
      );
    const client = deps.qr({ keyId: cfg.keyId, keySecret: cfg.keySecret });
    if (body.action === 'create')
      view = await rpc(deps, 'pos_qr_prepare', {
        p_actor: actor,
        p_key: body.key,
        p_items: body.items,
        p_expected: body.expected_total_paise,
        p_mode: cfg.mode,
        p_contact: body.contact ?? {},
      });
    else if (!view)
      view = await rpc(deps, 'pos_qr_state', {
        p_actor: actor,
        p_key: body.key,
      });
    if (view.payment_status === 'paid' || view.status === 'cancelled') return json(200, view, cors);
    if (view.mode !== cfg.mode)
      return json(
        409,
        {
          error:
            'Razorpay mode changed. The owner must reconcile this existing bill before proceeding.',
        },
        cors,
      );
    if (view.create_claimed) {
      try {
        const q = await client.create({
          type: 'upi_qr',
          name: 'Gaon Ki Sugandh POS',
          usage: 'single_use',
          fixed_amount: true,
          payment_amount: Number(view.total_paise),
          description: `Bill ${view.order_number}`,
          close_by: Math.floor(new Date(view.requested_close_by).getTime() / 1000),
          notes: { pos_order_id: view.order_id },
        });
        view = await attach(deps, q, view);
      } catch (e) {
        if (e instanceof RazorpayApiError && e.status >= 400 && e.status < 500) {
          view = await rpc(deps, 'pos_qr_cancel', {
            p_actor: actor,
            p_key: body.key,
            p_reason: 'Provider rejected QR creation',
          });
          return json(
            200,
            {
              ...view,
              issue:
                'Razorpay could not create the QR. Ask the owner to enable UPI QR Codes API and check Razorpay account settings.',
            },
            cors,
          );
        }
        return json(
          502,
          {
            error:
              'QR creation response is uncertain. Check payment status; do not start another payment.',
            code: 'QR_UNCERTAIN',
          },
          cors,
        );
      }
    } else {
      // The actor is passed only to server-side cancellation, never accepted from the browser.
      view = await check(client, deps, { ...view, actor });
    }
    if (body.action === 'cancel' && view.payment_status !== 'paid') {
      if (view.qr_id) {
        await client.close(view.qr_id);
        view = await check(client, deps, { ...view, actor });
        if (view.payment_status !== 'paid' && view.status !== 'cancelled' && !view.issue)
          return json(
            409,
            {
              error:
                'Razorpay has not confirmed that this QR is closed. Check again before taking another payment.',
            },
            cors,
          );
      } else if (Date.now() > new Date(view.requested_close_by).getTime() + 120000) {
        view = await rpc(deps, 'pos_qr_cancel', {
          p_actor: actor,
          p_key: body.key,
          p_reason: 'No provider QR found after creation recovery',
        });
      } else
        return json(
          409,
          {
            error:
              'QR creation is uncertain. Keep checking until the QR payment window and reconciliation buffer end before starting another payment.',
          },
          cors,
        );
    }
    const { actor: _actor, create_claimed: _claim, ...safe } = view;
    return json(200, safe, cors);
  } catch (e) {
    if ((e as any).code) return dbErrorResponse(e as any, cors);
    return json(
      502,
      {
        error: 'Could not verify Razorpay right now. Keep this bill open and check again.',
        code: 'QR_CHECK_FAILED',
      },
      cors,
    );
  }
}

// Called only after the existing raw-body webhook signature has been verified.
export async function processQrWebhook(evt: any, deps: Deps) {
  const id = evt?.payload?.qr_code?.entity?.id;
  const pid = evt?.payload?.payment?.entity?.id;
  if (typeof id !== 'string' || typeof pid !== 'string') throw Error('Incomplete QR webhook');
  const cfg = razorpayConfig(deps.env);
  if ('error' in cfg || !deps.qr) throw Error('QR verification is not configured');
  const client = deps.qr({ keyId: cfg.keyId, keySecret: cfg.keySecret });
  const q = await client.fetch(id);
  if (q.id !== id) throw Error('Provider QR identity mismatch');
  const oid = q.notes?.pos_order_id;
  if (!oid || !/^[0-9a-f-]{36}$/i.test(oid)) return; // Another QR in the merchant account.
  let view = await rpc(deps, 'pos_qr_for_provider', { p_order: oid });
  if (!view) return;
  if (view.mode !== cfg.mode) throw Error('QR payment mode mismatch');
  view = await attach(deps, q, view);
  const list = await client.payments(id);
  const payment = list.items.find((p) => p.id === pid);
  if (!payment) throw Error('Payment is not confirmed against this QR yet');
  await capture(deps, view, payment);
}
