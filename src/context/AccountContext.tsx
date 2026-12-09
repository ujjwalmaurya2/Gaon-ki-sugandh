import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useStore } from './StoreContext';
import { requireSupabase } from '../lib/supabase';
import type { CustomerDetails } from '../types';
export interface SavedAddress {id:string;label:'Home'|'Work'|'Other';contact_name:string;phone:string;line1:string;line2:string|null;landmark:string|null;city:string;state:string;pincode:string;is_default:boolean;lat:number|null;lng:number|null}
interface Details {contact:{name:string|null;phone:string|null;email:string|null;loginEmail:string|null};addresses:SavedAddress[]}
export const blankCustomer:CustomerDetails={name:'',phone:'',email:'',addressLine1:'',addressLine2:'',landmark:'',city:'',state:'',pincode:'',addressType:'Home'};
export function customerFromAccount(data:Details|null):CustomerDetails {
 const a=data?.addresses.find(a=>a.is_default)??data?.addresses[0];
 return {...blankCustomer,name:data?.contact.name||a?.contact_name||'',phone:data?.contact.phone||a?.phone||'',email:data?.contact.email??'',...(a?{addressLine1:a.line1,addressLine2:a.line2??'',landmark:a.landmark??'',city:a.city,state:a.state,pincode:a.pincode,addressType:a.label,lat:a.lat??undefined,lng:a.lng??undefined,locationSource:'map_pin' as const}:{} )};
}
const Context=createContext<ReturnType<typeof useAccountState>|null>(null);
export function useAccount(){const c=useContext(Context);if(!c)throw Error('AccountProvider missing');return c;}
function useAccountState(){
 const {userId,setDeliveryLocation}=useStore();
 const [record,setRecord]=useState<{user:string;data:Details}|null>(null),[open,setOpen]=useState(false),[error,setError]=useState(''),[loading,setLoading]=useState(false);
 const identity=useRef(userId);identity.current=userId;
 const previousUser=useRef(userId),hadSavedAddress=useRef(false);
 const data=record?.user===userId?record.data:null;
 const apply=(value:Details,user:string)=>{if(identity.current!==user)return;setRecord({user,data:value});const a=value.addresses.find(a=>a.is_default)??value.addresses[0];if(a)setDeliveryLocation({address:[a.line1,a.city].join(', '),pincode:a.pincode,addressLine1:a.line1,addressLine2:a.line2??'',landmark:a.landmark??'',city:a.city,state:a.state,lat:a.lat??undefined,lng:a.lng??undefined,locationSource:'map_pin'});else if(hadSavedAddress.current)setDeliveryLocation({address:'',pincode:''});hadSavedAddress.current=Boolean(a);};
 const reload=async()=>{if(!userId)return;const user=userId;setLoading(true);try{const r=await requireSupabase().rpc('get_account_details');if(r.error)throw r.error;apply(r.data,user);if(identity.current===user)setError('');}catch{if(identity.current===user)setError('Could not load saved details. Retry, or check that account migration 24 is installed.');}finally{if(identity.current===user)setLoading(false);}};
 useEffect(()=>{setRecord(null);setError('');setLoading(false);if(previousUser.current&&previousUser.current!==userId)setDeliveryLocation({address:'',pincode:''});previousUser.current=userId;hadSavedAddress.current=false;if(userId)void reload();},[userId]);
 const save=async(customer:CustomerDetails,address:boolean,id?:string)=>{if(!userId)throw Error('Sign in required');const user=userId;const r=await requireSupabase().rpc('save_account_details',{p_contact:{name:customer.name,phone:customer.phone,email:customer.email},p_address:address?customer:null,p_address_id:id??null});if(r.error)throw Error(r.error.message);apply(r.data,user);};
 const select=async(id:string)=>{if(!userId)return;const user=userId;const r=await requireSupabase().rpc('select_saved_address',{p_id:id});if(r.error)throw Error(r.error.message);apply(r.data,user);};
 return {data,open,setOpen,error,loading,reload,save,select,customer:customerFromAccount(data),selected:data?.addresses.find(a=>a.is_default)??data?.addresses[0]};
}
export function AccountProvider({children}:{children:ReactNode}){return <Context.Provider value={useAccountState()}>{children}</Context.Provider>;}
