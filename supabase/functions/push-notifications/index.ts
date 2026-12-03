import { createClient } from 'npm:@supabase/supabase-js@2';
// @deno-types="npm:@types/web-push@3.6.4"
import * as webpush from 'npm:web-push@4.0.0';
import { createPushHandler } from '../_shared/push-handler.ts';

const env=(key:string)=>Deno.env.get(key);
const serviceKey=env('SUPABASE_SERVICE_ROLE_KEY')||Object.values(JSON.parse(env('SUPABASE_SECRET_KEYS')||'{}'))[0] as string;
const db=createClient(env('SUPABASE_URL')!,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
Deno.serve(createPushHandler({
  db,env,
  user:async token=>{const {data,error}=await db.auth.getUser(token);return error?null:data.user?.id||null;},
  send:async(subscription,payload)=>{
    // Library generates RFC 8291 encrypted payload + RFC 8292 VAPID headers.
    // Standard fetch provides a strict timeout in Supabase's Deno runtime.
    const details=webpush.generateRequestDetails(subscription,payload,{TTL:3600,urgency:'normal',vapidDetails:{subject:env('VAPID_SUBJECT')!,publicKey:env('VAPID_PUBLIC_KEY')!,privateKey:env('VAPID_PRIVATE_KEY')!}});
    const response=await fetch(details.endpoint,{method:details.method,headers:details.headers,body:new Uint8Array(details.body!),redirect:'error',signal:AbortSignal.timeout(8000)});
    await response.body?.cancel();
    return response.status;
  },
}));
