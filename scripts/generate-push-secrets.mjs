// Writes secrets only to a git-ignored local file; never prints private values.
import { generateVAPIDKeys } from 'web-push';
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const destination = '.env.push.local';
const keys = generateVAPIDKeys();
writeFileSync(destination, `VAPID_PUBLIC_KEY=${keys.publicKey}\nVAPID_PRIVATE_KEY=${keys.privateKey}\nPUSH_SUBSCRIPTION_SECRET=${randomBytes(32).toString('base64')}\nVAPID_SUBJECT=mailto:REPLACE_WITH_STORE_CONTACT\nAPP_ORIGINS=https://REPLACE_WITH_STORE_ORIGIN\n`, {flag:'wx',mode:0o600});
console.log(`Created ${destination}. Add the real contact and origin before deploying. Copy VAPID_PUBLIC_KEY to VITE_VAPID_PUBLIC_KEY in the frontend environment. Keep this keypair stable.`);
