import test from 'node:test';
import assert from 'node:assert/strict';
import { saveWithExpiryRecovery } from '../../src/pwa/subscriptionRecovery.ts';
import { deliveryStatus } from '../../src/pwa/deliveryStatus.ts';
const expired=()=>Object.assign(new Error('expired'),{code:'SUBSCRIPTION_EXPIRED'});
function sub(){let removed=0;return {value:{unsubscribe:async()=>{removed++;return true;}} as unknown as PushSubscription,removed:()=>removed};}
test('provider-confirmed expired subscription is replaced and saved exactly once',async()=>{
  const old=sub(),fresh=sub();const saved:PushSubscription[]=[];let creates=0;
  await saveWithExpiryRecovery(old.value,false,async s=>{saved.push(s);if(s===old.value)throw expired();},async()=>{creates++;return fresh.value;});
  assert.equal(old.removed(),1);assert.equal(fresh.removed(),0);assert.equal(creates,1);assert.deepEqual(saved,[old.value,fresh.value]);
});
test('network/auth failures preserve an existing subscription and never rotate it',async()=>{
  const old=sub();let creates=0;
  await assert.rejects(saveWithExpiryRecovery(old.value,false,async()=>{throw new Error('offline');},async()=>{creates++;return sub().value;}),/offline/);
  assert.equal(old.removed(),0);assert.equal(creates,0);
});
test('browser-already-unsubscribed endpoints can still obtain a fresh subscription',async()=>{
  const old={unsubscribe:async()=>false} as unknown as PushSubscription,fresh=sub();let saves=0;
  await saveWithExpiryRecovery(old,false,async s=>{saves++;if(s===old)throw expired();},async()=>fresh.value);
  assert.equal(saves,2);assert.equal(fresh.removed(),0);
});
test('a replacement rejected by the backend is cleaned up without a retry loop',async()=>{
  const old=sub(),fresh=sub();let creates=0;
  await assert.rejects(saveWithExpiryRecovery(old.value,false,async()=>{throw expired();},async()=>{creates++;return fresh.value;}),/expired/);
  assert.equal(old.removed(),1);assert.equal(fresh.removed(),1);assert.equal(creates,1);
});
test('HTTP 410 result explains device renewal rather than changing VAPID keys',()=>{
  assert.match(deliveryStatus(410),/Reconnect notifications/);
  assert.match(deliveryStatus(201),/delivery is not confirmed/);
});
