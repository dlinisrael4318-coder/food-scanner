// Puts the food base, translations, embeddings and model into ../app. Run inside tools: node build.mjs
import fs from 'fs';
const J=f=>JSON.parse(fs.readFileSync(f,'utf8')),sp=s=>s?s.split(','):[],A='../app/';
const rows=fs.readFileSync('foods.txt','utf8').split('\n').filter(l=>l.trim()&&l[0]!='#').map(l=>l.trim().split('|'));
const E=J('emb16.json'),ids=rows.map(r=>r[0]);
if(ids.join()!=E.ids.join())throw Error('the food list changed: run "node embed.mjs 16" first');
const foods=rows.map(r=>({id:r[0],s:+r[1],g:sp(r[4]),b:sp(r[5]),t:r[6],m:r[7],w:sp(r[8])}));
const ui={...J('ui.json'),...J('ui.tr.json')},tags={...J('tags.json'),...J('tags.tr.json')};
const names={en:Object.fromEntries(rows.map(r=>[r[0],r[2]])),ru:Object.fromEntries(rows.map(r=>[r[0],r[3]])),...J('names.tr.json')};
const need=(v,what)=>{if(!v)throw Error('missing: '+what)};
for(const l in ui){
  for(const k in ui.en)need(ui[l][k],l+'.'+k);
  for(const f of foods){
    need(names[l][f.id],l+'.'+f.id);need(tags[l].t[f.t],l+'.tip.'+f.t);if(f.m)need(tags[l].m[f.m],l+'.note.'+f.m);
    for(const x of f.g)need(tags[l].g[x],x);for(const x of f.b)need(tags[l].b[x],x);for(const x of f.w)need(ids.includes(x),x);
  }
}
fs.mkdirSync(A+'model',{recursive:true});fs.mkdirSync(A+'vendor',{recursive:true});
fs.writeFileSync(A+'data.js','const DATA='+JSON.stringify({foods,names,ui,tags})+';\n');
fs.writeFileSync(A+'model/emb.bin',Buffer.from(Float32Array.from(E.vec.flat()).buffer));
if(fs.existsSync('v16.onnx'))fs.copyFileSync('v16.onnx',A+'model/vision.onnx');
for(const f of['ort.wasm.min.js','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm'])fs.copyFileSync('node_modules/onnxruntime-web/dist/'+f,A+'vendor/'+f);
console.log(foods.length,'foods,',Object.keys(ui).length,'languages');
