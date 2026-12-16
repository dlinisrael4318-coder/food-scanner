// Image recognition, off the main thread so the camera stays smooth.
importScripts('vendor/ort.wasm.min.js');
const N=224,D=512,M=[.48145466,.4578275,.40821073],S=[.26862954,.26130258,.27577711],SIZE=87461602;
let session,emb;
async function load(url){
  const r=await fetch(url);if(!r.ok)throw Error(url+' '+r.status);
  const rd=r.body.getReader(),parts=[];let got=0;
  for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;postMessage({progress:Math.min(1,got/SIZE)})}
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
const ready=(async()=>{
  ort.env.wasm.wasmPaths=new URL('vendor/',self.location.href).href;
  ort.env.wasm.numThreads=self.crossOriginIsolated?Math.min(4,navigator.hardwareConcurrency||2):1;
  const[m,e]=await Promise.all([load('model/vision.onnx'),fetch('model/emb.bin').then(r=>{if(!r.ok)throw Error('emb '+r.status);return r.arrayBuffer()})]);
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
