import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {serveStudio} from './studio/serve.mjs';
const root=path.dirname(fileURLToPath(import.meta.url)),host='127.0.0.1',port=Number(process.env.THERMOBUILDER_STUDIO_PORT||8770);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Ungültiger Studio-Port');
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'};
const server=http.createServer(async(req,res)=>{try{
 if(req.headers.host!==host+':'+port){res.writeHead(403,headers);return res.end();}
 const url=new URL(req.url,'http://'+host+':'+port);
 if(await serveStudio(req,res,url.pathname,root,headers))return;
 if(req.method==='GET'&&url.pathname==='/'){res.writeHead(302,{...headers,Location:'/studio/'});res.end();return;}
 if(req.method==='GET'&&url.pathname.startsWith('/pdfjs/')){const rel=url.pathname.slice(7),allowed=/^(?:build\/pdf\.(?:min|worker\.min|renderer)\.mjs|(?:cmaps|standard_fonts|iccs|wasm)\/[A-Za-z0-9_-][A-Za-z0-9._-]{0,100})$/.test(rel)&&!rel.includes('..');if(!allowed){res.writeHead(404,headers);return res.end();}const mime=rel.endsWith('.mjs')?'text/javascript; charset=utf-8':rel.endsWith('.wasm')?'application/wasm':rel.endsWith('.ttf')?'font/ttf':'application/octet-stream';try{const data=await fs.readFile(path.join(root,'custom_components','thermobuilder','www','pdfjs',rel));res.writeHead(200,{...headers,'Content-Type':mime});return res.end(data);}catch{res.writeHead(404,headers);return res.end();}}
 if(req.method==='GET'&&url.pathname==='/index.html'){res.writeHead(200,{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});res.end(await fs.readFile(path.join(root,'index.html')));return;}
 res.writeHead(404,headers);res.end();
 }catch{res.writeHead(500,headers);res.end();}});
 server.listen(port,host,()=>console.log('ThermoBuilder Studio: http://'+host+':'+port+'/studio/'));
