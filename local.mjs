import {createServer} from 'node:http';
import {execFile} from 'node:child_process';
import {readFile} from 'node:fs/promises';
const types={ 'Examen_tipo_Ciencia_de_Datos.pdf':'application/pdf', 'index.html':'text/html; charset=utf-8','app.js':'text/javascript; charset=utf-8','quiz.js':'text/javascript; charset=utf-8','reader.mjs':'text/javascript; charset=utf-8','pdf.min.mjs':'text/javascript; charset=utf-8','pdf.worker.min.mjs':'text/javascript; charset=utf-8'};
const server=createServer(async(req,res)=>{
 const pathname=new URL(req.url,'http://127.0.0.1').pathname;
 const file=pathname==='/'?'index.html':pathname.slice(1);
 if(!Object.hasOwn(types,file)){res.writeHead(404).end();return}
 try{const bytes=await readFile(new URL('./dist/'+file,import.meta.url));res.writeHead(200,{'Content-Type':types[file]}).end(bytes)}
 catch{res.writeHead(500).end()}
});
server.listen(8765,'127.0.0.1',()=>{
 const url='http://127.0.0.1:8765/';
 console.log('Simulador disponible en '+url);
 if(process.argv.includes('--open'))execFile('explorer.exe',[url],()=>{});
});
