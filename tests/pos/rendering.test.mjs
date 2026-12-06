import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
const {BitArray,Code128Reader}=createRequire(import.meta.url)('@zxing/library');

test('actual label SVG rectangles independently decode with quiet margins intact',async()=>{
  const server=await createServer({configFile:false,plugins:[react()],ssr:{external:['jsbarcode']},server:{middlewareMode:true},appType:'custom'});
  try{
    const {BarcodeGraphic}=await server.ssrLoadModule('/src/components/admin/BarcodeGraphic.tsx');
    for(const value of ['GKS000001000001','0001234567890','PACK-aZ/01']){
      const svg=renderToStaticMarkup(createElement(BarcodeGraphic,{value}));
      const width=Number(svg.match(/viewBox="0 0 (\d+) 60"/)[1]);
      const row=new BitArray(width*3);
      const bars=[...svg.matchAll(/<rect\b[^>]*>/g)].map(m=>m[0]).filter(r=>r.includes('fill="black"'));
      assert.ok(bars.length>20);
      for(const bar of bars){
        const x=Number(bar.match(/\bx="(\d+)"/)[1]),w=Number(bar.match(/\bwidth="(\d+)"/)[1]);
        assert.ok(x>=10&&x+w<=width-10,'bars leave both required quiet margins');
        for(let i=x*3;i<(x+w)*3;i++)row.set(i);
      }
      assert.equal(new Code128Reader().decodeRow(0,row).getText(),value);
    }
  }finally{await server.close();}
});
