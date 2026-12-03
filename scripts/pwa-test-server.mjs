// Test-only production server; diagnostic HTML stays outside dist and deployments.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve('dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp'};
createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://127.0.0.1:5182');
    let file=url.pathname==='/__pwa-test.html'?path.resolve('tests/pwa/browser-fixture.html'):path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
    if(file!==path.resolve('tests/pwa/browser-fixture.html')&&!file.startsWith(root+path.sep))throw new Error('Invalid path');
    let data;try{data=await readFile(file);}catch{file=path.join(root,'index.html');data=await readFile(file);}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);
  }catch{res.writeHead(404);res.end();}
}).listen(5182,'127.0.0.1',()=>console.log('PWA diagnostic server: http://127.0.0.1:5182/__pwa-test.html'));
