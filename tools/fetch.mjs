import fs from 'fs';fs.mkdirSync('imgs',{recursive:true});
const b='https://datasets-server.huggingface.co/rows?dataset=ethz%2Ffood101&config=default&split=validation';
const get=async u=>{for(let i=0;i<5;i++){const r=await fetch(u);if(r.ok)return r;await new Promise(s=>setTimeout(s,3000))}throw Error(u)};
let names,n=0;
for(let c=0;c<101;c++){try{const j=await(await get(`${b}&offset=${c*250+20}&length=4`)).json();names??=j.features.find(f=>f.name=='label').type.names;
 await Promise.all(j.rows.map(async r=>{const x=await get(r.row.image.src);fs.writeFileSync(`imgs/${names[r.row.label]}-${r.row_idx}.jpg`,Buffer.from(await x.arrayBuffer()));n++}))}catch(e){console.log(c,e.message.slice(0,80))}}
console.log(n)
