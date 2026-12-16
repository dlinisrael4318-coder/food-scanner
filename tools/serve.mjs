// Local server for ../app, reachable from this computer only: http://localhost:8123
import http from 'http';import fs from 'fs';import path from 'path';
const R=path.resolve(import.meta.dirname,'../app'),T={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript','.wasm':'application/wasm','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
http.createServer((q,s)=>{
  let p;try{p=path.join(R,decodeURIComponent(new URL(q.url,'http://x').pathname))}catch{s.writeHead(400).end();return}
  if(p.endsWith(path.sep))p+='index.html';
  if(!p.startsWith(R+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){s.writeHead(404).end();return}
  s.writeHead(200,{'content-type':T[path.extname(p)]||'application/octet-stream','content-length':fs.statSync(p).size});fs.createReadStream(p).pipe(s);
}).listen(8123,'localhost');
