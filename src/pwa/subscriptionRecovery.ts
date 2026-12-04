/** Renew only after the backend confirms expiry; never churn on a network error. */
export async function saveWithExpiryRecovery(
  initial: PushSubscription,
  created: boolean,
  save: (subscription: PushSubscription) => Promise<void>,
  create: () => Promise<PushSubscription>,
) {
  let subscription = initial;
  let ownsNew = created;
  try {
    try { await save(subscription); }
    catch (error) {
      if ((error as {code?:string})?.code !== 'SUBSCRIPTION_EXPIRED') throw error;
      // false means the browser already removed it; a fresh subscribe is still valid.
      await subscription.unsubscribe();
      subscription = await create();
      ownsNew = true;
      await save(subscription);
    }
  } catch (error) {
    if (ownsNew) await subscription.unsubscribe().catch(() => false);
    throw error;
  }
}
