import {handlePosQr} from '../_shared/posQr.ts';
import {deps} from '../_shared/deps.ts';
Deno.serve(req=>handlePosQr(req,deps));
