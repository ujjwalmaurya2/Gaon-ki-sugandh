import test from 'node:test';
import assert from 'node:assert/strict';
import { checkoutAddress } from '../../src/utils/checkoutAddress.ts';
const customer = {name:'Customer',phone:'9876543210',email:'test@example.invalid',addressLine1:'',city:'',state:'',pincode:'',addressType:'Home' as const};
const gps = {address:'Civil Lines, Prayagraj',addressLine1:'Lohia Marg',city:'Prayagraj',state:'Uttar Pradesh',pincode:'211001',lat:25.453,lng:81.835,locationSource:'gps' as const};
test('Guest GPS draft reaches checkout after login, preserves contact and does not replace a saved address',()=>{
  assert.deepEqual(checkoutAddress(customer,gps,false),{...customer,addressLine1:'Lohia Marg',addressLine2:'',landmark:'',city:'Prayagraj',state:'Uttar Pradesh',pincode:'211001',lat:25.453,lng:81.835,locationSource:'gps'});
  const saved={...customer,addressLine1:'Saved home'};
  assert.equal(checkoutAddress(saved,gps,true),saved);
  assert.equal(checkoutAddress(customer,{address:'',pincode:''},false),customer);
});
