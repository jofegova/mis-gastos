// Saca monto, fecha, comercio y forma de pago del texto de un ticket mexicano.
const plano=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const DIN=/(?<![\d.,\/:-])(-?\s?\$?\s?)(\d{1,3}(?:[,. ]\d{3})+|\d{1,7})(?:\s?[.,]\s?(\d{2}))?(?![\d%\/:]|[.,]\d)(\s?-)?/g;
// Importes de un texto, en centavos. Con centavos o signo de pesos son más confiables que un entero suelto.
export function importes(t){
  t=t.replace(/(?<=[\d.,$])[Oo](?=[\d.,\s]|$)/g,'0').replace(/(?<=[\d.,$])[lI](?=[\d.,\s]|$)/g,'1');const r=[];
  for(const m of t.matchAll(DIN)){const n=+m[2].replace(/\D/g,''),c=n*100+(+m[3]||0);if(c>0&&c<1e9)r.push({c:/-/.test(m[1])||m[4]?-c:c,fijo:!!m[3]||/\$/.test(m[1])})}
  return r}
// Junta en un renglón lo que está a la misma altura, siguiendo la inclinación del papel.
export function renglones(cs){
  const R=[];
  for(const c of[...cs].sort((a,b)=>a.x-a.w/2-(b.x-b.w/2))){let m=null;
    for(const r of R){const u=r.at(-1),dx=c.x-u.x,an=(u.a*u.w+c.a*c.w)/(u.w+c.w),dy=Math.abs(c.y-u.y-dx*Math.tan(an));
      if(c.x-c.w/2>u.x+u.w/2-Math.min(u.h,c.h)&&dy<.55*Math.min(u.h,c.h)&&(!m||dy<m.dy))m={r,dy}}
    m?m.r.push(c):R.push([c])}
  const an=[...cs].filter(c=>c.w>c.h*2).map(c=>c.a).sort((a,b)=>a-b),g=an[an.length>>1]||0;
  return R.map(r=>({cs:r,t:r.map(c=>c.t).join('  '),y:r[0].y*Math.cos(g)-r[0].x*Math.sin(g),h:Math.max(...r.map(c=>c.h))})).sort((a,b)=>a.y-b.y)}

const MES={ENE:1,JAN:1,FEB:2,MAR:3,ABR:4,APR:4,MAY:5,JUN:6,JUL:7,AGO:8,AUG:8,SEP:9,SET:9,OCT:10,NOV:11,DIC:12,DEC:12};
function fechas(t,hoy){
  const r=[],pon=(a,m,d,p)=>{a=+a;m=+m;d=+d;if(a<100)a+=2000;const f=new Date(a,m-1,d,12);if(f.getMonth()!==m-1||f.getDate()!==d)return;
    const dias=(hoy-f)/864e5;if(dias>-1&&dias<400)r.push({f:`${a}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`,p,dias})};
  const s=plano(t).replace(/(?<=\d)O|O(?=\d)/g,'0');
  for(const m of s.matchAll(/(?<!\d)(20\d\d)\s?[-\/.]\s?(\d{1,2})\s?[-\/.]\s?(\d\d?)(?!\d(?!\d?:))/g))pon(m[1],m[2],m[3],3);
  for(const m of s.matchAll(/(?<![\d\/.-])(\d{1,2})\s?([-\/.])\s?(\d{1,2})\s?\2\s?(20\d\d|\d\d)(?!\d(?!\d?:))/g)){const n=r.length;pon(m[4],m[3],m[1],m[4].length===4?3:2);
    // Algunas tiendas de Estados Unidos imprimen primero el mes.
    if(r.length===n)pon(m[4],m[1],m[3],m[4].length===4?2:1)}
  for(const m of s.matchAll(/(?<!\d)(\d{1,2})\s?(?:DE\s|[-\/. ])?\s?(ENE|JAN|FEB|MAR|ABR|APR|MAY|JUN|JUL|AGO|AUG|SEP|SET|OCT|NOV|DIC|DEC)[A-Z]*\.?\s?(?:DEL?\s|[-\/., ])?\s?(20\d\d|\d\d)(?!\d)/g))pon(m[3],MES[m[2]],m[1],3);
  return r}

const NOTOT=/SUB\s?-?T|AHORR|ARTIC|PIEZA|PRODUC|PUNTOS|DESC|I\.?V\.?A\b|IEPS|IMPUEST|NUMERO|\bNO\.|UNIDAD|CANT|CAMBIO|LITROS/;
const TOT=/\bT[O0]T[A4][L1I]?\b|\bTOTAL|A PAGAR/;
function total(R){
  const S=R.map(r=>plano(r.t).replace(/\(?\b(CON |INCLUYE |MAS )?I\.?V\.?A\.? ?(INCLUIDO|INCL\.?)?\)?/g,x=>/INCL|CON/.test(x)?'':x)),cand=new Map(),suma=(c,p)=>{if(c>0)cand.set(c,(cand.get(c)||0)+p)};
  const de=i=>{const v=importes(R[i].t.replace(/\d{1,2}\s?%/g,''));return v.filter(x=>x.fijo).at(-1)||v.at(-1)};
  const solo=i=>R[i]&&/^[\s$\d.,-]*(M\.?N\.?|MXN)?$/.test(S[i])?de(i):null;
  const val=re=>{for(let i=0;i<R.length;i++)if(re.test(S[i])){const v=de(i)||solo(i+1);if(v?.c>0)return v.c}return 0};
  let hay=false;
  S.forEach((s,i)=>{
    if(TOT.test(s)&&!NOTOT.test(s)){const v=de(i)||solo(i+1)||solo(i-1);if(v){hay=true;suma(v.c,(v.fijo?6:3)+(/A PAGAR|TOTAL\s*(M\.?N|MXN|\$|:|\d|$)/.test(s)?1:0)+i/S.length)}}
    else if(/\b(IMPORTE|MONTO|VENTA|CARGO|COMPRA)\b/.test(s)&&!NOTOT.test(s)){const v=de(i);if(v?.fijo)suma(v.c,2)}
    else if(/TARJETA|VISA|MASTER|DEBITO|CREDITO|AMEX/.test(s)){const v=importes(R[i].t).filter(x=>x.fijo).at(-1);if(v)suma(v.c,3)}});
  const ef=val(/EFECTIVO|\bPAGO\b|RECIBIDO/),ca=val(/CAMBIO/),st=val(/SUB\s?-?TOTAL/),iva=val(/\bI\.?V\.?A\b/);
  if(ef&&ca&&ef>ca)suma(ef-ca,4);if(ef&&!ca)suma(ef,2);
  if(st&&iva&&cand.has(st+iva))suma(st+iva,3);if(st&&!hay)suma(st,1);
  let o=[...cand].sort((a,b)=>b[1]-a[1]);
  if(!o.length){const v=R.flatMap(r=>importes(r.t)).filter(x=>x.fijo&&x.c>0).map(x=>x.c).sort((a,b)=>b-a);if(v.length)return{c:v[0],seguro:false}}
  return o.length?{c:o[0][0],seguro:o[0][1]>=6&&!(o[1]&&o[1][1]>o[0][1]-2)}:null}

const RUIDO=/\bR\.?\s?F\.?\s?C\b|\bTEL|SUC(URSAL|\.)|\bCALLE\b|\bAV(E|\.|ENIDA)?\b|\bCOL\.|\bC\.?P\.?\s?\d|CARR\.|TICKET|FOLIO|FECHA|\bHORA\b|\bCAJ|BIENVENID|GRACIAS|FACTURA|NOTA DE|REGIMEN|WWW|HTTP|@|S\.?A\.?\s?(P\.?I\.?)?\s?DE\s?C\.?\s?V|S\.? DE R\.?L|ESTACION DE|AFILIACION|\bBANCO\b|BBVA|SANTANDER|BANORTE|MESA|MESERO|TERMINAL|^VENTA$|COPIA|CLIENTE|TOTAL|TARJETA|\d{5}|\d DE \p{L}+ (DE )?20\d\d/u;
const MENOR=new Set(['de','del','la','las','los','el','y','e','en']);
export const titulo=s=>s===s.toUpperCase()?s.toLowerCase().replace(/[\p{L}\d']+/gu,(p,i)=>i&&MENOR.has(p)?p:p[0].toUpperCase()+p.slice(1)):s;
function comercio(R,arriba){
  const c=R.slice(0,Math.max(4,Math.min(9,arriba))).map((r,i)=>{const t=r.cs.map(x=>x.t).join(' ').replace(/^[^\p{L}\d]+|[^\p{L}\d)]+$/gu,'').trim(),l=(t.match(/\p{L}/gu)||[]).length,p=Math.min(...r.cs.map(x=>x.p));
    return{t,v:l<3||l<t.length*.55||t.length>38||p<.75||RUIDO.test(plano(t))?0:r.h*(1-.08*i)}}).sort((a,b)=>b.v-a.v)[0];
  if(c?.v)return titulo(c.t).slice(0,40);
  // Sin nombre comercial se usa la razón social.
  const s=R.slice(0,9).find(r=>/S\.?A\.?\s?DE\s?C\.?\s?V|DE R\.?L/.test(plano(r.t)));
  return s?titulo(s.t.replace(/,?\s*S\.?\s?A\.?\s?(P\.?I\.?)?\s?DE\s?C\.?\s?V.*|,?\s*S\.? DE R\.?L.*/i,'').trim()).slice(0,40):''}

function pago(R){
  const s=plano(R.map(r=>r.t).join('\n')),d=/DEBITO/.test(s),c=/CREDITO/.test(s),e=/EFECTIVO/.test(s);
  return d&&!c?'Débito':c&&!d?'Crédito':/TRANSFERENCIA|\bSPEI\b/.test(s)?'Transferencia':e&&!d&&!c&&!/TARJETA|VISA|MASTERCARD/.test(s)?'Efectivo':''}

const GIRO=[['Salud',/FARMACI|HOSPITAL|CLINICA|LABORATORIO|DENTAL|OPTICA|MEDIC/],['Transporte',/GASOLIN|COMBUSTIBLE|MAGNA|DIESEL|\bLITROS\b|ESTACIONAMIENTO|CASETA|TAXI|AUTOBUS/],['Diversión',/CINE|TEATRO|BOLETO/],['Ropa',/ZAPAT|CALZADO|\bROPA\b|BOUTIQUE|PANTALON|CAMISA/],['Casa',/FERRETER|MUEBLE|TLAPALER|PINTURAS/],['Comida',/RESTAURAN|TAQUER|CAFE|COCINA|FONDA|PIZZA|PANADER|SUPER|ABARROT|MERCADO|TORTILL|COMIDA|TACOS|REFRESCO|LECHE|COCA|CARNICER|POLLO/]];
export function interpreta(cs,hoy=new Date()){
  const R=renglones(cs),f=R.flatMap(r=>fechas(r.t,hoy)).sort((a,b)=>b.p-a.p||a.dias-b.dias)[0],m=total(R);
  const nombre=comercio(R,Math.ceil(R.length*.35)),n=plano(nombre),s=plano(R.map(r=>r.t).join('\n'));
  return{centavos:m?.c||0,seguro:!!m?.seguro,fecha:f?.f||'',comercio:nombre,pago:pago(R),cat:(GIRO.find(g=>g[1].test(n))||GIRO.find(g=>g[1].test(s))||[''])[0]}}
