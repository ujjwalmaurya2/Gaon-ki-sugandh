import { handleVerify } from '../_shared/handlers.ts';
import { deps } from '../_shared/deps.ts';

Deno.serve((req) => handleVerify(req, deps));
