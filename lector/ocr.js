// Lee el texto de una foto en el propio teléfono: primero ubica los renglones y luego reconoce cada uno.
// Usa ONNX Runtime Web y los modelos PP-OCRv6 (ver LICENCIAS.txt). No envía nada a ningún lado.
const LADO=1280;
const gira=({px,w,h},n)=>{ // n cuartos de vuelta a la derecha
  if(!n)return{px,w,h};const W=n%2?h:w,H=n%2?w:h,o=new Uint8ClampedArray(px.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const X=n===1?h-1-y:n===2?w-1-x:y,Y=n===1?x:n===2?h-1-y:w-1-x,a=(y*w+x)*4,b=(Y*W+X)*4;o[b]=px[a];o[b+1]=px[a+1];o[b+2]=px[a+2];o[b+3]=255}
  return{px:o,w:W,h:H}};
// Promedia los pixeles al reducir, para no perder trazos finos.
function reduce({px,w,h},W,H){
  const o=new Float32Array(W*H*3),sx=w/W,sy=h/H,nx=Math.max(1,Math.round(sx)),ny=Math.max(1,Math.round(sy));
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){let r=0,g=0,b=0;
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const X=Math.min(w-1,(x+(i+.5)/nx)*sx|0),Y=Math.min(h-1,(y+(j+.5)/ny)*sy|0),k=(Y*w+X)*4;r+=px[k];g+=px[k+1];b+=px[k+2]}
    const n=nx*ny,k=(y*W+x)*3;o[k]=r/n;o[k+1]=g/n;o[k+2]=b/n}
  return o}
// Rectángulo inclinado de menor área que envuelve los puntos.
function caja(p){
  p.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const media=q=>{const c=[];for(const a of q){while(c.length>1&&cr(c.at(-2),c.at(-1),a)<=0)c.pop();c.push(a)}c.pop();return c};
  const c=[...media(p),...media([...p].reverse())];if(c.length<3)return null;let m=null;
  for(let i=0;i<c.length;i++){const a=c[i],b=c[(i+1)%c.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!L)continue;
    const ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L;let u0=1/0,u1=-1/0,v0=1/0,v1=-1/0;
    for(const[x,y]of c){const u=x*ux+y*uy,v=y*ux-x*uy;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}
    const A=(u1-u0)*(v1-v0);if(!m||A<m.A)m={A,ux,uy,w:u1-u0,h:v1-v0,cx:(u0+u1)/2*ux-(v0+v1)/2*uy,cy:(u0+u1)/2*uy+(v0+v1)/2*ux}}
  if(!m)return null;
  // El eje largo queda lo más horizontal posible.
  let{ux,uy,w,h}=m;if(Math.abs(ux)<Math.abs(uy)){[ux,uy]=[uy,-ux];[w,h]=[h,w]}if(ux<0){ux=-ux;uy=-uy}
  return{ux,uy,w,h,cx:m.cx,cy:m.cy}}

export async function crea(ort,det,rec,letras){
  const op={executionProviders:['wasm'],graphOptimizationLevel:'all',enableCpuMemArena:false};
  const sd=await ort.InferenceSession.create(det,op),sr=await ort.InferenceSession.create(rec,op);
  async function ubica(im,lado){
    const e=Math.min(1,lado/Math.max(im.w,im.h)),W=Math.max(32,Math.round(im.w*e/32)*32),H=Math.max(32,Math.round(im.h*e/32)*32);
    const s=reduce(im,W,H),n=W*H,t=new Float32Array(n*3),M=[.485,.456,.406],D=[.229,.224,.225];
    for(let c=0;c<3;c++)for(let i=0;i<n;i++)t[c*n+i]=(s[i*3+2-c]/255-M[c])/D[c];
    const x=new ort.Tensor('float32',t,[1,3,H,W]),r=await sd.run({[sd.inputNames[0]]:x}),m=r[sd.outputNames[0]].data;
    const v=new Uint8Array(n),pila=[],cs=[],kx=im.w/W,ky=im.h/H;
    for(let i=0;i<n;i++){if(v[i]||m[i]<.3)continue;v[i]=1;pila.push(i);let sum=0,k=0;const b=[];
      while(pila.length){const p=pila.pop(),X=p%W,Y=p/W|0;sum+=m[p];k++;let borde=false;
        for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const a=X+dx,c=Y+dy;if(a<0||c<0||a>=W||c>=H){borde=true;continue}const q=c*W+a;if(m[q]<.3)borde=true;else if(!v[q]){v[q]=1;pila.push(q)}}
        if(borde)b.push([X*kx,Y*ky],[(X+1)*kx,Y*ky],[X*kx,(Y+1)*ky],[(X+1)*kx,(Y+1)*ky])}
      if(k<12||sum/k<.5)continue;const c=caja(b);if(!c)continue;
      const d=c.w*c.h*1.6/(2*(c.w+c.h));c.w+=2*d;c.h+=2*d;if(c.h>8&&c.w>8)cs.push(c)}
    return cs}
  async function reconoce(im,c){
    const H=48,W=Math.min(1600,Math.max(48,Math.ceil(c.w/c.h*H/8)*8)),t=new Float32Array(3*H*W).fill(0),{px,w,h}=im,anc=Math.min(W,Math.round(c.w/c.h*H));
    for(let y=0;y<H;y++)for(let x=0;x<anc;x++){
      const u=((x+.5)/anc-.5)*c.w,v=((y+.5)/H-.5)*c.h,X=Math.min(w-1.001,Math.max(0,c.cx+u*c.ux-v*c.uy-.5)),Y=Math.min(h-1.001,Math.max(0,c.cy+u*c.uy+v*c.ux-.5));
      const x0=X|0,y0=Y|0,fx=X-x0,fy=Y-y0,k=(y0*w+x0)*4,k2=k+w*4;
      for(let q=0;q<3;q++){const z=2-q;t[(q*H+y)*W+x]=((px[k+z]*(1-fx)+px[k+4+z]*fx)*(1-fy)+(px[k2+z]*(1-fx)+px[k2+4+z]*fx)*fy)/127.5-1}}
    const r=await sr.run({[sr.inputNames[0]]:new ort.Tensor('float32',t,[1,3,H,W])}),o=r[sr.outputNames[0]],[,T,C]=o.dims,d=o.data;
    let s='',p=0,n=0,ant=0;
    for(let i=0;i<T;i++){let b=0,mx=-1;for(let j=0;j<C;j++)if(d[i*C+j]>mx){mx=d[i*C+j];b=j}if(b&&b!==ant){s+=letras[b];p+=mx;n++}ant=b}
    return{t:s.trim(),p:n?p/n:0}}
  // Una hoja con letra pequeña necesita un lado mayor que un ticket.
  return async function lee(im,avance=()=>{},lado=LADO){
    let cs=await ubica(im,lado);avance(.3);
    const ancho=cs.filter(c=>c.w>c.h*1.5).length,alto=cs.filter(c=>c.h>c.w*1.5).length;
    if(alto>ancho){im=gira(im,1);cs=await ubica(im,lado)}
    // De cabeza, los renglones se leen con muy poca seguridad.
    const largos=[...cs].filter(c=>c.w>c.h*2.5).sort((a,b)=>b.w-a.w).slice(1,6);let p=0;
    for(const c of largos)p+=(await reconoce(im,c)).p/largos.length;
    if(largos.length>2&&p<.8){const o=gira(im,2),g=c=>({...c,cx:im.w-c.cx,cy:im.h-c.cy});let q=0;for(const c of largos)q+=(await reconoce(o,g(c))).p/largos.length;if(q>p){cs=cs.map(g);im=o}}
    const r=[];let i=0;
    for(const c of cs){const x=await reconoce(im,c);avance(.3+.7*++i/cs.length);if(x.t&&x.p>.5)r.push({t:x.t,p:x.p,x:c.cx,y:c.cy,w:c.w,h:c.h,a:Math.atan2(c.uy,c.ux)})}
    return r}
}
