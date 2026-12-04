import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Check, Send } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { pushRequest } from '../../pwa/push';
import { deliveryStatus } from '../../pwa/deliveryStatus';

interface Campaign {id:string;title:string;body:string;category:string;audience:string;destination:string;image:string|null;label:string;status:string;created_by:string;created_at:string;eligible:number;attempted:number;accepted:number;failed:number}
const initial=()=>({id:crypto.randomUUID(),title:'',body:'',category:'General Updates',audience:'all',destination:'/',image:'',label:''});
const categories=['Special Offers','New Products','Discounts','Festival Campaigns','General Updates'];
const input='w-full rounded-xl border border-brand-border bg-white px-3 py-2.5 text-sm focus:ring-2 focus:ring-brand-green/30';
export function PushNotificationsTab() {
  const {isOwner,products}=useStore();
  const [form,setForm]=useState(initial);
  const [history,setHistory]=useState<Campaign[]>([]);
  const [page,setPage]=useState(0);
  const [filter,setFilter]=useState('all');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [confirm,setConfirm]=useState<Campaign|null>(null);
  const [results,setResults]=useState<{id:string;title:string;attempts:{status:string;provider_status:number|null;created_at:string}[]}|null>(null);
  const resultsPanel=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(results){resultsPanel.current?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'});resultsPanel.current?.focus({preventScroll:true});}
  },[results]);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const fetchHistory=useCallback(()=>pushRequest({action:'history',page,status:filter}),[page,filter]);
  const load=async()=>{
    try {const data=await fetchHistory();if(mounted.current)setHistory(data.campaigns);}
    catch(e){if(mounted.current)setMessage(e instanceof Error?e.message:'Could not load history.');}
  };
  useEffect(()=>{
    if(!isOwner)return;
    let cancelled=false;
    void fetchHistory().then(data=>{if(!cancelled)setHistory(data.campaigns);}).catch(e=>{if(!cancelled)setMessage(e.message);});
    return()=>{cancelled=true;};
  },[isOwner,fetchHistory]);
  if(!isOwner)return null;
  const change=(key:string,value:string)=>setForm(f=>({...f,[key]:value,id:crypto.randomUUID()}));
  const save=async(send:boolean)=>{
    setBusy(true);setMessage('');
    try {const {campaign}=await pushRequest({action:'save',...form});if(send)setConfirm(campaign);else setMessage('Draft saved.');await load();}
    catch(e){setMessage(e instanceof Error?e.message:'Could not save campaign.');}
    finally{setBusy(false);}
  };
  const send=async()=>{
    if(!confirm)return;
    setBusy(true);setMessage('Processing in batches. Provider acceptance is not a device delivery receipt.');
    const id=confirm.id;setConfirm(null);
    try {
      let done=false;
      while(!done&&mounted.current){
        const data=await pushRequest({action:'send',id});done=data.done;
        if(mounted.current&&data.campaign)setMessage(`${data.campaign.attempted} attempted · ${data.campaign.accepted} accepted by provider · ${data.campaign.failed} failed or unknown${done?' — complete.':' — processing…'}`);
      }
      await load();
    }catch(e){setMessage(e instanceof Error?e.message:'Processing stopped. Check history; resume after the processing lease expires.');await load();}
    finally{if(mounted.current)setBusy(false);}
  };
  return <div className="space-y-5">
    <div><h2 className="text-xl font-black flex items-center gap-2"><Bell className="text-brand-green" size={22}/> Push Notifications</h2><p className="text-xs text-brand-muted mt-2">Owner access · Send store updates to shoppers who opted in.</p></div>
    {message&&<p role="status" className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm">{message}</p>}
    <div className="grid lg:grid-cols-[1.3fr_1fr] gap-5">
      <form className="p-5 bg-white border border-brand-border rounded-2xl space-y-4" onSubmit={e=>{e.preventDefault();void save(true);}}>
        <label className="block text-xs font-bold">Use an existing product (optional)<select className={`${input} mt-1`} defaultValue="" onChange={e=>{const p=products.find(p=>p.id===e.target.value);if(p)setForm(f=>({...f,id:crypto.randomUUID(),title:p.name.slice(0,80),body:p.description.slice(0,240),destination:`/?product=${encodeURIComponent(p.id)}`,image:p.image.startsWith('/products/')?p.image:'',category:'New Products'}));}}><option value="">Custom notification</option>{products.filter(p=>p.isAvailable).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="block text-xs font-bold">Title <span className="font-normal">({form.title.length}/80)</span><input required maxLength={80} className={`${input} mt-1`} value={form.title} onChange={e=>change('title',e.target.value)}/></label>
        <label className="block text-xs font-bold">Message <span className="font-normal">({form.body.length}/240)</span><textarea required maxLength={240} rows={3} className={`${input} mt-1`} value={form.body} onChange={e=>change('body',e.target.value)}/></label>
        <div className="grid sm:grid-cols-2 gap-3"><label className="text-xs font-bold">Category<select className={`${input} mt-1`} value={form.category} onChange={e=>change('category',e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label className="text-xs font-bold">Audience<select className={`${input} mt-1`} value={form.audience} onChange={e=>change('audience',e.target.value)}><option value="all">All active subscribers</option><option value="registered">Subscribers with accounts</option></select></label></div>
        <label className="block text-xs font-bold">Destination (internal product or collection)<input required maxLength={500} className={`${input} mt-1`} value={form.destination} onChange={e=>change('destination',e.target.value)}/></label>
        <label className="block text-xs font-bold">Product image (optional)<select className={`${input} mt-1`} value={form.image} onChange={e=>change('image',e.target.value)}><option value="">No image</option>{products.filter(p=>p.image.startsWith('/products/')).map(p=><option key={p.id} value={p.image}>{p.name}</option>)}</select></label>
        <label className="block text-xs font-bold">Campaign label (optional)<input maxLength={80} className={`${input} mt-1`} value={form.label} onChange={e=>change('label',e.target.value)}/></label>
        <div className="flex gap-3"><button disabled={busy} className="bg-brand-green text-white rounded-xl py-3 px-4 text-xs font-bold disabled:opacity-50 flex items-center gap-2"><Send size={14}/> Review and send</button><button disabled={busy||!form.title.trim()||!form.body.trim()} type="button" onClick={()=>void save(false)} className="border rounded-xl px-4 py-3 text-xs font-bold disabled:opacity-50">Save draft</button></div>
      </form>
      <aside><div className="rounded-2xl p-5 bg-stone-100 border border-brand-border"><p className="text-[10px] font-bold tracking-widest text-brand-muted mb-4">NOTIFICATION PREVIEW</p><div className="bg-white rounded-xl p-4 shadow-sm"><div className="flex items-center gap-2 text-[10px] text-brand-muted"><img src="/icons/icon-192.png" alt="" className="w-6 h-6"/> Gaon Ki Sugandh · now</div><h3 className="font-bold text-sm mt-3 break-words">{form.title||'Your notification title'}</h3><p className="text-xs mt-1 break-words">{form.body||'Your message appears here.'}</p>{form.image&&<img src={form.image} alt="Selected campaign product" className="w-full max-h-48 object-contain mt-3 rounded-lg"/>}</div><p className="text-[11px] text-brand-muted mt-3">Rendering varies by device and browser. Tapping opens {form.destination}. The brand icon is fixed.</p></div><p className="text-xs text-brand-muted p-4">Campaigns use the saved content. Confirm details before sending. Scheduling and automatic retry are unavailable; interrupted campaigns can be resumed from history. No prices or discounts are invented.</p></aside>
    </div>
    {confirm&&<section role="alertdialog" aria-modal="false" aria-labelledby="push-confirm-title" className="bg-amber-50 border border-amber-300 rounded-2xl p-5"><h3 id="push-confirm-title" className="font-bold">Send “{confirm.title}”?</h3><p className="text-sm mt-2">Audience: {confirm.audience==='all'?'all active subscribers':'active subscribers with accounts'}. This sends real notifications. Repeating this campaign ID will not resend processed recipients.</p><div className="flex gap-3 mt-4"><button disabled={busy} onClick={()=>void send()} className="bg-brand-green text-white rounded-xl px-4 py-3 text-xs font-bold">Confirm and send</button><button onClick={()=>setConfirm(null)} className="px-4 py-3 text-xs font-bold">Keep as draft</button></div></section>}
    <section className="bg-white border border-brand-border rounded-2xl p-5"><div className="flex flex-wrap justify-between gap-3 items-center"><h3 className="font-black">Campaign history</h3><select aria-label="Filter campaign history" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}} className="border rounded-lg p-2 text-xs"><option value="all">All statuses</option>{['draft','sending','completed','partially_failed','failed'].map(s=><option key={s}>{s}</option>)}</select><button onClick={()=>void load()} className="text-xs font-bold text-brand-green">Refresh</button></div>
      {!history.length&&<p className="text-sm text-brand-muted my-5">No campaigns to show.</p>}
      <div className="divide-y">{history.map(c=><article key={c.id} className="py-4 text-xs space-y-2"><div className="flex justify-between gap-3"><strong>{c.title}</strong><span className="capitalize">{c.status.replace('_',' ')}</span></div><p>{c.category} · {c.audience==='all'?'All subscribers':'Registered subscribers'} · {new Date(c.created_at).toLocaleString()}</p><p className="text-brand-muted break-all">Creator: {c.created_by}</p><p>{c.eligible} eligible · {c.attempted} attempted · <span className="text-brand-green">{c.accepted} accepted</span> · {c.failed} failed/unknown</p>{['draft','sending'].includes(c.status)&&<button disabled={busy} onClick={()=>setConfirm(c)} className="text-brand-green font-bold disabled:opacity-50">{c.status==='draft'?'Review and send':'Review and resume'}</button>}{c.status==='completed'&&<span className="inline-flex gap-1 text-brand-green"><Check size={12}/> Provider processing complete; device delivery unconfirmed.</span>}<button className="font-bold underline ml-3" onClick={()=>{void pushRequest({action:'results',id:c.id}).then(data=>setResults({id:c.id,title:c.title,attempts:data.attempts})).catch(e=>setMessage(e.message));}}>View send results</button>{results?.id===c.id&&<div ref={resultsPanel} tabIndex={-1} role="region" aria-label="Notification send results" className="my-3 border rounded-xl p-3 text-xs"><div className="flex justify-between gap-2"><strong>Latest 20 attempts: {results.title}</strong><button onClick={()=>setResults(null)}>Close</button></div><p className="text-brand-muted my-2">404/410: expired device. 429/5xx: provider rejection. Unknown: no confirmed response; automatically resending could duplicate a notification.</p>{results.attempts.map((a,i)=><p key={i}>{a.status} · {a.provider_status??'No response'} · {deliveryStatus(a.provider_status)} · {new Date(a.created_at).toLocaleString()}</p>)}</div>}</article>)}</div>
      <div className="flex justify-between text-xs font-bold pt-4"><button disabled={page===0||busy} onClick={()=>setPage(p=>p-1)}>Previous</button><span>Page {page+1}</span><button disabled={history.length<20||busy} onClick={()=>setPage(p=>p+1)}>Next</button></div>
    </section>
  </div>;
}
