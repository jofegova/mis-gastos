// Guarda la app en el teléfono para abrirla sin internet.
const C='mis-gastos-11',F=['./','index.html','manifest.webmanifest','icono-180.png','icono-512.png','lector/lector.js','lector/ocr.js','lector/ticket.js','lector/ort.js','lector/estado.js','lector/subir.js','lector/pdf.js','lector/pdf.worker.js','lector/letras.txt','img/agua.webp','img/luz.webp','img/gas.webp','img/internet.webp','img/gasolina.webp','img/auto.webp','img/comida.webp','img/super.webp','img/casa.webp','img/salud.webp','img/ropa.webp','img/diversion.webp','img/recibo.webp','img/otros.webp','img/tarjeta.webp','img/monte-dia.webp','img/monte-ocaso.webp','img/monte-noche.webp','img/luna.webp','img/pastel.webp','img/cima.webp','img/gente.webp'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('mis-gastos-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
  // Los archivos grandes del lector de tickets los guarda lector/lector.js en su propia caja, 'lector-1'.
  if(/\/lector\/[^/]+\.(wasm|onnx)$/.test(new URL(e.request.url).pathname))return;
  e.respondWith(caches.open(C).then(async c=>{
    const g=await c.match(e.request,{ignoreSearch:true});
    const red=fetch(e.request.url,{cache:'no-cache'}).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});
    if(g){e.waitUntil(red.catch(()=>{}));return g}
    return red}));
});
