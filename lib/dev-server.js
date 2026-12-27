/** Local development with the real TiDB database; no fake results fallback. */
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import handler from '../api/poll.js';
const root=fileURLToPath(new URL('../public/',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.svg':'image/svg+xml'};
createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/api/poll'){
      const chunks=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>400000){res.writeHead(413,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'So‘rov juda katta.'}));return;}chunks.push(chunk);}
      req.body=Buffer.concat(chunks);
      // Match Vercel's simple req/res contract.
      res.status=n=>{res.statusCode=n;return res};
      res.json=data=>res.end(JSON.stringify(data));
      return await handler(req,res);
    }
    const route=decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname);
    const path=resolve(root,'.'+route);
    if(!path.startsWith(resolve(root)+sep)){res.writeHead(403);res.end();return}
    const data=await readFile(path);
    res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(data);
  }catch{if(!res.headersSent)res.writeHead(404);res.end('Topilmadi.');}
}).listen(Number(process.env.PORT||3000),'127.0.0.1',()=>console.log('KM Pulse: http://127.0.0.1:'+Number(process.env.PORT||3000)));
