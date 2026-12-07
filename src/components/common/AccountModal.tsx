import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../../context/StoreContext';
import { blankCustomer, customerFromAccount, useAccount } from '../../context/AccountContext';
import { CheckoutDeliverySection } from '../checkout/CheckoutDeliverySection';
import { SignInPanel } from './SignInModal';
import { requireSupabase } from '../../lib/supabase';
export function AccountModal(){
 const a=useAccount();const {userId}=useStore();
 return a.open?<AccountDialog key={userId??'guest'}/>:null;
}
function AccountDialog(){
 const dialog=useRef<HTMLElement>(null);
 const a=useAccount();const {userId,signOut,deliverySettings,isPincodeServiceable,settings,showToast,isStaff,setActiveView}=useStore();
 const [form,setForm]=useState(a.customer),[editing,setEditing]=useState<string|undefined>(),[addressMode,setAddressMode]=useState(false),[busy,setBusy]=useState(false),[pin,setPin]=useState(false);
 useEffect(()=>{setForm(a.customer);setEditing(a.selected?.id);setAddressMode(false);},[a.data,userId]);
 useEffect(()=>{if(!a.open)return;const before=document.activeElement as HTMLElement|null;const overflow=document.body.style.overflow;document.body.style.overflow='hidden';const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!busy)a.setOpen(false);if(e.key==='Tab'){const fields=[...(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href]')??[])].filter(el=>el.getClientRects().length);const first=fields[0],last=fields.at(-1);if(first&&e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(last&&!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};window.addEventListener('keydown',key);return()=>{document.body.style.overflow=overflow;window.removeEventListener('keydown',key);before?.focus();};},[a.open,busy]);
 if(!a.open)return null;
 const act=async(fn:()=>Promise<unknown>)=>{setBusy(true);try{await fn();}catch(e){showToast((e as Error).message,'error');}finally{setBusy(false);}};
 return createPortal(<div className="fixed inset-0 z-[90] bg-black/60 p-3 flex items-center justify-center"><section ref={dialog} role="dialog" aria-modal="true" aria-labelledby="account-heading" className="bg-white rounded-2xl max-w-xl w-full max-h-[92dvh] overflow-y-auto p-5 space-y-4">
  <div className="flex justify-between items-center"><h2 id="account-heading" className="font-black text-lg">My account & addresses</h2><button autoFocus disabled={busy} aria-label="Close account" onClick={()=>a.setOpen(false)} className="border px-3 py-2 rounded-xl">Close</button></div>
  {!userId?<SignInPanel heading="Continue with Google to save and restore your details."/>:<>
   {a.loading&&<p role="status">Loading saved details…</p>}{a.error&&<p role="alert" className="text-red-700 text-sm">{a.error} <button onClick={a.reload} className="underline">Retry</button></p>}
   <p className="text-xs text-brand-muted">Google sign-in: {a.data?.contact.loginEmail}. Your contact email below can be different. Saving a phone number does not verify it by OTP.</p>
   <form onSubmit={e=>{e.preventDefault();void act(async()=>{await a.save(form,addressMode,editing);showToast('Your details are saved to your account','success');});}} className="space-y-3">
    <fieldset disabled={busy||a.loading} className="space-y-3">
     <label className="block text-xs font-bold">Full name<input required maxLength={120} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} className="block border rounded-xl w-full mt-1 p-3" autoComplete="name"/></label>
     <label className="block text-xs font-bold">Mobile number<input required type="tel" inputMode="tel" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} className="block border rounded-xl w-full mt-1 p-3" autoComplete="tel"/></label>
     <label className="block text-xs font-bold">Contact email<input type="email" maxLength={254} value={form.email} onChange={e=>setForm({...form,email:e.target.value})} className="block border rounded-xl w-full mt-1 p-3" autoComplete="email"/></label>
     {addressMode&&<CheckoutDeliverySection customer={form} onChange={setForm} deliverySettings={deliverySettings} pinConfirmed={pin} onConfirmPin={setPin} isPincodeServiceable={isPincodeServiceable} estimatedDeliveryTime={settings.estimatedDeliveryTime}/>}
     <button className="bg-brand-green text-white font-bold px-4 py-3 rounded-xl">{busy?'Saving…':addressMode?'Save address & details':'Save contact details'}</button>
    </fieldset>
   </form>
   <div className="flex justify-between gap-3"><h3 className="font-bold">Saved addresses</h3><button disabled={busy} className="font-bold text-brand-green" onClick={()=>{setForm({...blankCustomer,name:a.customer.name,phone:a.customer.phone,email:a.customer.email});setEditing(undefined);setPin(false);setAddressMode(true);}}>+ Add address</button></div>
   {a.data?.addresses.length===0&&<p className="text-sm text-brand-muted">Add your first delivery address or save it during checkout.</p>}
   {a.data?.addresses.map(address=><article key={address.id} className={`border rounded-xl p-3 text-sm space-y-2 ${a.selected?.id===address.id?'border-brand-green bg-emerald-50':''}`}><strong>{address.label}{a.selected?.id===address.id?' · Deliver here':''}</strong><p>{[address.line1,address.line2,address.landmark,address.city,address.state,address.pincode].filter(Boolean).join(', ')}</p><div className="flex gap-4">
    <button disabled={busy} className="font-bold text-brand-green" onClick={()=>void act(async()=>{await a.select(address.id);showToast('Delivery address selected','success');})}>Use address</button>
    <button disabled={busy} className="underline" onClick={()=>{setForm(customerFromAccount({...a.data!,addresses:[address]}));setEditing(address.id);setPin(false);setAddressMode(true);}}>Edit</button>
    <button disabled={busy} className="text-red-700" onClick={()=>{if(confirm('Delete this saved address? Existing orders keep their original address.'))void act(async()=>{const r=await requireSupabase().from('addresses').delete().eq('id',address.id);if(r.error)throw Error(r.error.message);await a.reload();});}}>Delete</button>
   </div></article>)}
   <div className="border-t pt-4 flex flex-wrap gap-4"><button onClick={()=>{setActiveView('orders');a.setOpen(false);}} className="font-bold text-brand-green">My orders</button>{isStaff&&<button onClick={()=>{setActiveView('admin');a.setOpen(false);}} className="font-bold text-brand-green">Store admin</button>}<button disabled={busy} onClick={()=>void act(async()=>{await signOut();a.setOpen(false);})} className="font-bold text-red-700">Log out</button></div>
  </>}
 </section></div>,document.body);
}
