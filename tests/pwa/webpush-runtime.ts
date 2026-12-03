// Run with Deno 2: exercises the exact server library and standard fetch path.
// @deno-types="npm:@types/web-push@3.6.4"
import * as webpush from 'npm:web-push@4.0.0';
import { createECDH, randomBytes } from 'node:crypto';
import ece from 'npm:http_ece@1.2.1';

const keys=webpush.generateVAPIDKeys();
const receiver=createECDH('prime256v1');receiver.generateKeys();
const auth=randomBytes(16);
const subscription={endpoint:'https://fcm.googleapis.com/test-not-sent',keys:{p256dh:receiver.getPublicKey().toString('base64url'),auth:auth.toString('base64url')}};
const payload=JSON.stringify({title:'Protocol test',body:'No real device contacted.'});
const details=webpush.generateRequestDetails(subscription,payload,{TTL:60,vapidDetails:{subject:'mailto:test@example.org',publicKey:keys.publicKey,privateKey:keys.privateKey}});
if(!details.headers.Authorization?.startsWith('vapid ') || details.headers['Content-Encoding']!=='aes128gcm')throw new Error('Missing VAPID/encryption headers');
const decrypted=ece.decrypt(details.body,{version:'aes128gcm',privateKey:receiver,authSecret:auth});
if(decrypted.toString()!==payload)throw new Error('Encrypted Web Push payload failed to round trip');
// Exercise Deno's fetch BodyInit conversion against a local loopback server.
const server=Deno.serve({hostname:'127.0.0.1',port:0,onListen(){}},async request=>{
  if((await request.arrayBuffer()).byteLength!==details.body!.length)return new Response(null,{status:400});
  return new Response(null,{status:201});
});
try {
  const response=await fetch(`http://127.0.0.1:${server.addr.port}`,{method:details.method,headers:details.headers,body:new Uint8Array(details.body!),signal:AbortSignal.timeout(3000)});
  if(response.status!==201)throw new Error('Deno transport failed');
  console.log('PASS: Deno 2 Web Push encryption, VAPID and fetch transport. No real notifications sent.');
}finally{await server.shutdown();}
