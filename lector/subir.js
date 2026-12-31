// Abre los archivos de un estado de cuenta (PDF o fotos) y devuelve sus movimientos. Nada sale del teléfono.
import{celdas,movimientos}from'./estado.js';
const LADO=2600,DETALLE=1920,HOJAS=30,FOTOS=12;
const E=(tipo,m)=>Object.assign(Error(m||tipo),{tipo});
const pinta=(w,h,f)=>{const c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h);const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';
  return Promise.resolve(f(x,c)).then(()=>{const d=x.getImageData(0,0,c.width,c.height),r={px:d.data,w:c.width,h:c.height};c.width=c.height=0;return r})};
async function foto(f){
  const u=URL.createObjectURL(f);
  try{const i=new Image();i.src=u;await i.decode().catch(()=>{throw E('foto')});const e=Math.min(1,LADO/Math.max(i.naturalWidth,i.naturalHeight));
    return await pinta(i.naturalWidth*e,i.naturalHeight*e,(x,c)=>x.drawImage(i,0,0,c.width,c.height))}
  finally{URL.revokeObjectURL(u)}}
// Lector de fotos: el mismo de los tickets. Se cierra al terminar para liberar memoria.
function lector(avance,fin){
  let w;try{w=new Worker(new URL('lector.js',import.meta.url),{type:'module'})}catch{throw E('viejo')}
  fin.push(()=>w.terminate());
  return(im,n,de)=>new Promise((si,no)=>{
    fin.push(()=>no(E('cancelado')));
    w.onerror=e=>{e.preventDefault?.();no(E(navigator.onLine?'lector':'red'))};
    w.onmessage=({data:d})=>{if(d.paso==='baja')avance('Descargando el lector de fotos, solo esta vez…',d.v);else if(d.paso==='lee')avance(de>1?`Leyendo la hoja ${n+1} de ${de}…`:'Leyendo la foto…',(n+d.v)/de);else if(d.paso==='fin')si(d.r);else no(E(d.red?'red':'lector'))};
    w.postMessage({...im,lado:DETALLE},[im.px.buffer])})}
async function abrePdf(f,clave,fin){
  const L=await import('./pdf.js').catch(()=>{throw E(navigator.onLine?'viejo':'red')});
  L.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.js',import.meta.url).href;
  const t=L.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false,enableXfa:false,verbosity:0});fin.push(()=>t.destroy());
  // Muchos bancos protegen el PDF con contraseña. Se usa solo para abrirlo y no se guarda.
  let mal=null;t.onPassword=async(pon,razon)=>{const c=await clave(razon===2);if(c==null){mal=E('cancelado');t.destroy()}else pon(c)};
  try{return{L,doc:await t.promise}}catch(x){throw mal||E('pdf',x?.message)}}
async function texto({L,doc},avance){
  const r=[];for(let n=1;n<=Math.min(doc.numPages,HOJAS);n++){
    avance(`Leyendo la hoja ${n} de ${doc.numPages}…`,n/doc.numPages);
    const p=await doc.getPage(n),v=p.getViewport({scale:1}),c=await p.getTextContent();
    r.push(celdas(c.items.filter(i=>i.str?.trim()).map(i=>{const m=L.Util.transform(v.transform,i.transform),a=Math.atan2(m[1],m[0]),h=Math.hypot(m[2],m[3])||i.height,w=i.width;
      return Math.abs(a)>.1?null:{t:i.str,p:1,a:0,w,h,x:m[4]+w/2,y:m[5]-h*.35}}).filter(Boolean)));p.cleanup()}
  return r}
// `clave(mal)` pide la contraseña y devuelve null si se cancela. `fin` recibe lo que hay que cerrar al terminar o cancelar.
export async function lee(archivos,hoy,avance,clave,fin){
  const esPdf=f=>/pdf/i.test(f.type)||/\.pdf$/i.test(f.name),partes=[];let ocr=null;
  const deFotos=async(ims,de)=>{ocr??=lector(avance,fin);const r=[];for(let n=0;n<de;n++)r.push(await ocr(await ims(n),n,de));return r};
  const fotos=archivos.filter(f=>!esPdf(f));
  if(fotos.length>FOTOS)throw E('muchas');
  let hojas=0;
  for(const f of archivos.filter(esPdf)){
    avance('Abriendo el PDF…',0);const d=await abrePdf(f,clave,fin),t=await texto(d,avance);hojas+=d.doc.numPages;
    if(movimientos(t,hoy).movs.length)partes.push(...t);
    else{ // Sin texto útil: es un PDF escaneado y se lee como foto.
      const n=Math.min(d.doc.numPages,FOTOS);
      partes.push(...await deFotos(async k=>{const p=await d.doc.getPage(k+1),v=p.getViewport({scale:1}),q=p.getViewport({scale:LADO/Math.max(v.width,v.height)});return pinta(q.width,q.height,x=>p.render({canvasContext:x,viewport:q}).promise)},n))}
    await d.doc.destroy()}
  if(fotos.length)partes.push(...await deFotos(k=>foto(fotos[k]),fotos.length));
  return{...movimientos(partes,hoy),recortado:hojas>HOJAS}}
