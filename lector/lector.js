// Lee el ticket en segundo plano, para que la pantalla no se congele. La foto no sale del teléfono.
import*as ort from'./ort.js';
import{crea}from'./ocr.js';
import{interpreta}from'./ticket.js';
// Archivos grandes y su tamaño exacto: se bajan una vez y quedan guardados para usarse sin internet.
// Si cambia alguno, hay que cambiar también el nombre 'lector-1', aquí, en sw.js y en index.html.
const GRANDES={'ort.wasm':14848852,'renglones.onnx':2432880,'letras.onnx':12112240},CAJA='lector-1',TODO=Object.values(GRANDES).reduce((a,b)=>a+b);
let bajado=0;
// Sin esa caja (modo privado) el lector funciona, pero se baja cada vez.
const abre=async()=>{try{return await caches.open(CAJA)}catch{return null}};
async function trae(n){
  const u=new URL(n,import.meta.url).href,c=await abre(),g=await c?.match(u);
  if(g){const b=await g.arrayBuffer();if(b.byteLength===GRANDES[n]){bajado+=b.byteLength;return new Uint8Array(b)}}
  const r=await fetch(u).catch(()=>{throw Error('red')});if(!r.ok)throw Error('red');
  const o=new Uint8Array(GRANDES[n]),l=r.body.getReader();let k=0;
  for(;;){const{done,value}=await l.read().catch(()=>{throw Error('red')});if(done)break;if(k+value.length>o.length)throw Error('red');o.set(value,k);k+=value.length;bajado+=value.length;postMessage({paso:'baja',v:bajado/TODO})}
  if(k!==o.length)throw Error('red');
  await c?.put(u,new Response(o)).catch(()=>{});return o}
let lee;
const prepara=async()=>{
  const[w,d,l,t]=await Promise.all([...Object.keys(GRANDES).map(trae),fetch(new URL('letras.txt',import.meta.url)).then(r=>r.text(),()=>{throw Error('red')})]);
  ort.env.wasm.numThreads=1;ort.env.wasm.wasmBinary=w;return crea(ort,d,l,t.split('\n'))};
onmessage=async e=>{
  try{lee??=prepara();const f=await lee;postMessage({paso:'lee',v:0});
    const{lado,...im}=e.data,cs=await f(im,v=>postMessage({paso:'lee',v}),lado);
    // Con `lado` se pide el texto de una hoja (estado de cuenta); sin él, los datos de un ticket.
    postMessage({paso:'fin',r:lado?cs:interpreta(cs)})}
  catch(x){lee=null;bajado=0;postMessage({paso:'error',red:x?.message==='red',t:String(x?.message||x)})}};
