import { campaign, endpoint, hash, protect } from './push-validation.ts';

export interface PushDeps {
  db: any;
  env(name:string):string|undefined;
  user(token:string):Promise<string|null>;
  send(subscription:{endpoint:string;keys:{auth:string;p256dh:string}},payload:string):Promise<number>;
}
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function result<T extends {error?:unknown;data?:any}>(r:T):any {if(r.error)throw new Error('Database operation could not be completed.');return r.data;}
export function createPushHandler(deps:PushDeps) {
  return async (req:Request):Promise<Response> => {
    const origins=(deps.env('APP_ORIGINS')||'').split(',').map(s=>s.trim()).filter(Boolean);
    const origin=req.headers.get('origin')||'';
    const headers={'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':origins.includes(origin)?origin:'null','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS','Vary':'Origin'};
    const json=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers});
    if(origin&&!origins.includes(origin))return json(403,{error:'Origin not allowed.'});
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
    if(req.method!=='POST')return json(405,{error:'POST required.'});
    try {
      const raw=await req.text();
      if(raw.length>12000)return json(413,{error:'Request too large.'});
      let body;try{body=JSON.parse(raw);}catch{return json(400,{error:'Invalid JSON.'});}
      if(!body||typeof body!=='object')return json(400,{error:'Invalid request.'});
      const token=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');
      const user=token?await deps.user(token):null;
      if(['subscribe','unsubscribe'].includes(body.action)) {
        const secret=deps.env('PUSH_SUBSCRIPTION_SECRET');
        if(!secret)return json(503,{error:'Notification subscription setup is incomplete.'});
        if(!/^[a-f0-9]{64}$/.test(body.deviceToken||''))return json(400,{error:'Invalid device capability.'});
        const ip=req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'unknown';
        if(!result(await deps.db.rpc('push_rate_limit',{p_key:await hash(secret+ip)})))return json(429,{error:'Too many requests. Please try later.'});
        const unsubscribe=body.action==='unsubscribe';
        const url=endpoint(unsubscribe?body.endpoint:body.subscription?.endpoint);
        const deviceHash=await hash(body.deviceToken);
        if(!unsubscribe) {
          const previous=result(await deps.db.from('push_subscriptions').select('device_hash,status').eq('endpoint',url).maybeSingle());
          if(previous&&previous.device_hash!==deviceHash)return json(403,{error:'This device cannot change that subscription.'});
          if(previous?.status==='invalid')return json(410,{error:'This notification subscription has expired. Reconnect notifications on this device.',code:'SUBSCRIPTION_EXPIRED'});
        }
        let keys='';
        if(!unsubscribe) {
          const k=body.subscription?.keys;
          if(!k||!/^B[A-Za-z0-9_-]{86}$/.test(k.p256dh||'')||!/^[A-Za-z0-9_-]{22}$/.test(k.auth||''))return json(400,{error:'Invalid subscription keys.'});
          keys=await protect(JSON.stringify({p256dh:k.p256dh,auth:k.auth}),secret);
        }
        const saved=result(await deps.db.rpc('push_save_subscription',{p_endpoint:url,p_hash:deviceHash,p_keys:keys,p_customer:user,p_platform:typeof body.platform==='string'?body.platform.slice(0,60):'',p_unsubscribe:unsubscribe}));
        return saved?json(200,{saved:true}):json(403,{error:'This device cannot change that subscription. Reset notification permission and subscribe again.'});
      }
      if(!user)return json(401,{error:'Sign in as the store owner.'});
      const profile=result(await deps.db.from('profiles').select('role,is_active').eq('id',user).maybeSingle());
      if(profile?.role!=='owner'||!profile.is_active)return json(403,{error:'Only the active store owner can manage campaigns.'});
      if(body.action==='history') {
        const page=Math.max(0,Math.min(10000,Number(body.page)||0));
        let query=deps.db.from('notification_campaigns').select('*').order('created_at',{ascending:false});
        if(['draft','sending','completed','partially_failed','failed'].includes(body.status))query=query.eq('status',body.status);
        return json(200,{campaigns:result(await query.range(page*20,page*20+19))});
      }
      if(body.action==='results'&&UUID.test(body.id||'')) {
        return json(200,{attempts:result(await deps.db.from('notification_delivery_attempts').select('status,provider_status,created_at').eq('campaign_id',body.id).order('created_at',{ascending:false}).limit(20))});
      }
      if(body.action==='save') {
        if(!UUID.test(body.id||''))return json(400,{error:'A valid campaign identifier is required.'});
        const fields=campaign(body);
        const existing=result(await deps.db.from('notification_campaigns').select('*').eq('id',body.id).maybeSingle());
        if(existing)return json(200,{campaign:existing}); // Idempotent save: immutable draft snapshot.
        const recent=await deps.db.from('notification_campaigns').select('id',{count:'exact',head:true}).eq('created_by',user).gte('created_at',new Date(Date.now()-3600000).toISOString());
        if(recent.error)throw new Error('Could not check campaign limit.');
        if((recent.count||0)>=10)return json(429,{error:'Campaign limit reached. Please try later.'});
        const saved=await deps.db.from('notification_campaigns').insert({...fields,id:body.id,created_by:user}).select().single();
        if(saved.error?.code==='23505')return json(409,{error:'Campaign already exists. Refresh history before sending.'});
        return json(200,{campaign:result(saved)});
      }
      if(body.action!=='send'||!UUID.test(body.id||''))return json(400,{error:'Invalid campaign action.'});
      if(!deps.env('VAPID_PUBLIC_KEY')||!deps.env('VAPID_PRIVATE_KEY')||!deps.env('VAPID_SUBJECT')||!deps.env('PUSH_SUBSCRIPTION_SECRET'))return json(503,{error:'Web Push server secrets are not configured.'});
      const claimed=await deps.db.rpc('push_claim_campaign',{p_id:body.id,p_owner:user});
      if(claimed.error)return json(409,{error:'Campaign is processing or unavailable. Refresh history; interrupted batches can resume after two minutes.'});
      const c=claimed.data;
      if(!c?.id)return json(200,{done:true,duplicate:true});
      // Durable cursor, 20 recipients per invocation and at most 5 provider calls concurrently.
      let query=deps.db.from('push_subscriptions').select('id,endpoint,encrypted_keys').eq('status','active').lte('created_at',c.created_at).order('id').limit(21);
      if(c.audience==='registered')query=query.not('customer_id','is',null);
      if(c.cursor_id)query=query.gt('id',c.cursor_id);
      const rows=result(await query), batch=rows.slice(0,20);
      for(let start=0;start<batch.length;start+=5) {
        await Promise.all(batch.slice(start,start+5).map(async(s:any)=>{
          // A unique ledger row is committed before sending: retries skip ambiguous outcomes.
          const ledger=await deps.db.from('notification_delivery_attempts').insert({campaign_id:c.id,subscription_id:s.id,status:'attempting'}).select('id').single();
          if(ledger.error?.code==='23505')return;
          const attempt=result(ledger);
          let code=0;
          try {
            const keys=JSON.parse(await protect(s.encrypted_keys,deps.env('PUSH_SUBSCRIPTION_SECRET')!,true));
            code=await deps.send({endpoint:endpoint(s.endpoint),keys},JSON.stringify({campaignId:c.id,title:c.title,body:c.body,url:c.destination,image:c.image}));
          } catch { /* Provider timeout/unknown; never log secrets or auto-replay. */ }
          result(await deps.db.from('notification_delivery_attempts').update({status:code>=200&&code<300?'accepted':code?'failed':'unknown',provider_status:code||null}).eq('id',attempt.id));
          if(code===404||code===410)result(await deps.db.from('push_subscriptions').update({status:'invalid',encrypted_keys:'',invalidated_at:new Date().toISOString()}).eq('id',s.id));
          else if(code>=200&&code<300)result(await deps.db.from('push_subscriptions').update({last_accepted_at:new Date().toISOString()}).eq('id',s.id));
        }));
      }
      const done=rows.length<=20;
      const updated=result(await deps.db.rpc('push_finish_batch',{p_id:c.id,p_token:c.lease_token,p_cursor:batch.at(-1)?.id||c.cursor_id,p_done:done}));
      return json(200,{campaign:updated,done});
    } catch(e) {
      const message=e instanceof Error?e.message:'';
      if(/Invalid|Choose an internal|Destination|Use an existing|Unsupported push/.test(message))return json(400,{error:message});
      return json(500,{error:'Notification operation could not finish. Check campaign history before retrying.'});
    }
  };
}
