// Image recognition, off the main thread so the camera stays smooth.
importScripts('vendor/ort.wasm.min.js');
const N=224,D=512,M=[.48145466,.4578275,.40821073],S=[.26862954,.26130258,.27577711],SIZE=87461602;
let session,emb;
// The model comes from a fast mirror on the first visit (checked by hash), then from this device's cache; our own copy is the fallback.
const LOCAL='model/vision.onnx',MIRROR='https://huggingface.co/Xenova/clip-vit-base-patch16/resolve/342fdf2f67aded64d138ff074745fb4a5d2bba5f/onnx/vision_model_quantized.onnx',SHA='44eece4fe5fe4e0359a88268a327adf758633a1aade3917690b952bef1501f96',CACHE='food-scanner-v1';
async function load(url){
  const r=await fetch(url);if(!r.ok)throw Error(url+' '+r.status);
  const rd=r.body.getReader(),parts=[];let got=0;
  for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;postMessage({progress:Math.min(1,got/SIZE)})}
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
async function model(){
  const cache=await self.caches?.open(CACHE).catch(()=>null),key=new URL(LOCAL,self.location.href).href;
  if(await cache?.match(key))return load(LOCAL);
  try{
    const m=await load(MIRROR),h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',m))].map(x=>x.toString(16).padStart(2,'0')).join('');
    if(h!=SHA)throw Error('mirror file does not match');
    await cache?.put(key,new Response(m)).catch(()=>{});
    return m;
  }catch(e){console.warn(e);return load(LOCAL)}
}
const ready=(async()=>{
  ort.env.wasm.wasmPaths=new URL('vendor/',self.location.href).href;
  ort.env.wasm.numThreads=self.crossOriginIsolated?Math.min(4,navigator.hardwareConcurrency||2):1;
  const[m,e]=await Promise.all([model(),fetch('model/emb.bin').then(r=>{if(!r.ok)throw Error('emb '+r.status);return r.arrayBuffer()})]);
  emb=new Float32Array(e);
  session=await ort.InferenceSession.create(m,{executionProviders:['wasm']});
  postMessage({ready:true});
})().catch(e=>postMessage({error:String(e)}));

onmessage=async({data:{id,rgba}})=>{
  await ready;if(!session)return;
  try{
    const t=new Float32Array(3*N*N);
    for(let i=0;i<N*N;i++)for(let c=0;c<3;c++)t[c*N*N+i]=(rgba[i*4+c]/255-M[c])/S[c];
    const t0=performance.now(),o=(await session.run({pixel_values:new ort.Tensor('float32',t,[1,3,N,N])})).image_embeds.data;
    const q=Math.hypot(...o),n=emb.length/D,p=new Float32Array(n);let max=-1e9,z=0;
    for(let k=0;k<n;k++){let a=0;for(let j=0;j<D;j++)a+=emb[k*D+j]*o[j];p[k]=100*a/q;if(p[k]>max)max=p[k]}
    for(let k=0;k<n;k++)z+=p[k]=Math.exp(p[k]-max);
    for(let k=0;k<n;k++)p[k]/=z;
    postMessage({id,p,ms:performance.now()-t0});
  }catch(e){postMessage({id,fail:String(e)})}
};
