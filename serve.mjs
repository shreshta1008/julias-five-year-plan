// Tiny static server: node serve.mjs, then open http://localhost:8123
import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const root=path.dirname(fileURLToPath(import.meta.url));const T={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.bin':'application/octet-stream','.jpg':'image/jpeg','.png':'image/png','.hdr':'application/octet-stream'};
http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);if(!f.startsWith(root))return r.writeHead(403).end();
 fs.readFile(f,(e,d)=>{if(e)return r.writeHead(404).end('not found');r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(process.env.PORT||8123,()=>console.log('http://localhost:'+(process.env.PORT||8123)));
