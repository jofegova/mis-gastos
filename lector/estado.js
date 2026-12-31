// Saca los movimientos de un estado de cuenta mexicano a partir de su texto, ya sea de un PDF o de una foto.
// Sigue el formato que piden Banxico y CONDUSEF para tarjetas de crédito, y otros renglones con fecha, descripción y monto.
import{renglones,titulo}from'./ticket.js';
// Cambia letra por letra, para que las posiciones coincidan con el texto original.
const plano=s=>Array.from({length:s.length},(_,i)=>s[i].normalize('NFD')[0].toUpperCase()[0]).join('');
const MES={ENE:1,JAN:1,FEB:2,MAR:3,ABR:4,APR:4,MAY:5,JUN:6,JUL:7,AGO:8,AUG:8,SEP:9,SET:9,OCT:10,NOV:11,DIC:12,DEC:12};
const NM='(ENE(?:RO)?|JAN|FEB(?:RERO)?|MAR(?:ZO)?|ABR(?:IL)?|APR|MAYO?|JUN(?:IO)?|JUL(?:IO)?|AGO(?:STO)?|AUG|SEPT?(?:IEMBRE)?|SET|OCT(?:UBRE)?|NOV(?:IEMBRE)?|DIC(?:IEMBRE)?|DEC)(?![A-Z])\\.?';
const F1=new RegExp(`(?<!\\d)(\\d{1,2})\\s?(?:DE\\s|[-\\/.])?\\s?${NM}(?:\\s?[-\\/.]\\s?(20\\d\\d|\\d\\d(?!\\d))|\\s(?:DEL?\\s)?(20\\d\\d))?`),F2=/(?<!\d)(\d{1,2})\s?([-\/.])\s?(\d{1,2})\s?\2\s?(20\d\d|\d\d(?!\d))/,F3=/(?<!\d)(\d{1,2})\/(\d{1,2})(?![\d\/])/,F4=new RegExp(`(?<![A-Z])${NM}\\s?(\\d{1,2})(?!\\d)(?:,?\\s(20\\d\\d))?`);
const TIPOS=[[F1,m=>[m[1],MES[m[2].slice(0,3)],m[3]||m[4]]],[F2,m=>[m[1],m[3],m[4]]],[F3,m=>[m[1],m[2]]],[F4,m=>[m[2],MES[m[1].slice(0,3)],m[3]]]].map(([r,f])=>[r,new RegExp('^'+r.source),f]);
const dos=n=>String(n).padStart(2,'0');
// Primera fecha del texto. Sin año, toma el más reciente que no pase de `tope`.
function fecha(s,tope,inicio=true){
  let g=null;for(const[re,ri,f]of TIPOS){
    const m=(inicio?ri:re).exec(s);if(!m||g&&g.i<=m.index)continue;
    let[d,mm,a]=f(m).map(x=>x&&+x);if(!(mm>=1&&mm<=12&&d>=1&&d<=31))continue;
    if(!a){a=+tope.slice(0,4);if(`${a}-${dos(mm)}-${dos(d)}`>tope)a--}else if(a<100)a+=2000;
    if(d>new Date(a,mm,0).getDate())continue;g={f:`${a}-${dos(mm)}-${dos(d)}`,i:m.index,fin:m.index+m[0].length}}
  return g}
const DIN=/(?:([+\-−–])\s*)?(?:(?:MXN|M\.?N\.?)\s?)?\$?\s*(?<![\d.,:\/])(\d{1,3}(?:[.,]\d{3})+|\d+)[.,](\d{2})(?![\d%\/:]|[.,]\d|\s?%)(-|\s?CR\b)?/g;
const dinero=s=>[...s.matchAll(DIN)].map(m=>({c:+m[2].replace(/\D/g,'')*100+ +m[3],neg:!!m[1]&&m[1]!=='+'||!!m[4],pos:m[1]==='+',i:m.index,fin:m.index+m[0].length}));
// En las fotos, algunos números se leen como letras o con espacios de más.
const cifras=t=>t.replace(/(?<=[\d.,$-])[Oo](?=[\d.,\s-]|$)/g,'0').replace(/(?<=[\d.,$-])[lI|](?=[\d.,\s-]|$)/g,'1').replace(/(?<=\d) (?=[.,]\d{2}(?!\d))|(?<=\d[.,]) (?=\d{2,3}(?!\d))/g,'').replace(/(?<![A-Za-z])[S§](?=\d{1,3}(?:,\d{3})*\.\d\d)/g,'$');

const ABONO=/\bPAGO\b.*(GRACIAS|SPEI|INTERBANC|RECIBID|TDC|TARJETA|BANCA|TRANSF|VENTANILLA|PRACTICAJA)|GRACIAS POR (SU|TU) PAGO|^(SU |TU )?(PAGO|ABONO)\b(?! (DE )?SERV)|DEVOLUCION|BONIFICACION|REEMBOLSO|REVERSO|CASH ?BACK/;
const GIRO=[
  ['Comida',/OXXO|7.?ELEVEN|SEVEN ELEVEN|CIRCLE K|WAL.?MART|WM EXPRESS|SUPERCENTER|AURRERA|SORIANA|CHEDRAUI|LA COMER\b|FRESKO|CITY MARKET|\bH\.?E\.?B\b|COSTCO|\bSAMS\b|CASA LEY|TIENDAS? 3B|STARBUCKS|RAPPI|\bVIPS\b|\bTOKS\b|SANBORNS|MCDONALD|BURGER|DOMINO|PIZZA|SUBWAY|\bKFC\b|CARLS JR|LITTLE CAESAR|\bREST(AU|\b)|TAQU|TACO|\bCAFE|COCINA|FONDA|PANAD|PASTEL|\bSUPER\b|ABARR|MERCADO(?! ?(LIBRE|PAGO))|TORTILL|CARNIC|POLLO|MARISC|SUSHI|\bBAR\b|HELAD|FRUT|CREMER|ALSEA/],
  ['Transporte',/\bUBER\b|\bDIDI\b|CABIFY|INDRIVE|PEMEX|GASOL|COMBUST|\bBP\b|\bSHELL\b|\bMOBIL\b|G500|HIDROSINA|ESTACION|\bPARK|TELEVIA|\bPASE\b|CAPUFE|CASETA|AUTOP|VOLARIS|VIVA ?AER|AEROMEX|\bADO\b|AUTOBUS|\bETN\b|PRIMERA PLUS|\bTAXI|\bMETRO\b|ECOBICI|LLANT|REFACC|AUTOZONE|VERIFIC/],
  ['Servicios',/\bCFE\b|TELMEX|TELCEL|\bAT ?&? ?T\b|MOVISTAR|\bIZZI\b|TOTAL ?PLAY|MEGACABLE|\bSKY\b|\bAGUA\b|SACMEX|NATURGY|GAS NATURAL|ICLOUD|APPLE\.?COM|GOOGLE|MICROSOFT|DROPBOX|OPENAI|CLAUDE|ANTHROPIC|SEGUROS?\b|\bGNP\b|QUALITAS|\bAXA\b|TESORERIA|PREDIAL|COLEGI|UNIVERSI|ESCUELA/],
  ['Diversión',/NETFLIX|SPOTIFY|DISNEY|\bHBO\b|\bMAX\b|\bVIX\b|CRUNCHYROLL|YOUTUBE|CINEPOLIS|CINEMEX|\bCINE\b|TICKETMASTER|BOLETIA|TEATRO|\bSTEAM|PLAYSTATION|XBOX|NINTENDO|HOTEL|AIRBNB|BOOKING|EXPEDIA|GANDHI|\bGYM|SMART ?FIT|SPORTS WORLD/],
  ['Salud',/FARMA|\bFARM\b|SIMILARES|BENAVIDES|HOSPITAL|CLINICA|LABORAT|CHOPO|DENTAL|DENTIST|OPTICA|MEDIC|SALUD|DOCTOR/],
  ['Ropa',/LIVERPOOL|SUBURBIA|PALACIO DE HIERRO|\bSEARS\b|COPPEL|\bZARA\b|\bH ?& ?M\b|BERSHKA|PULL ?& ?BEAR|STRADIVARIUS|\bC ?& ?A\b|SHEIN|\bNIKE|ADIDAS|LEVIS|ZAPAT|CALZAD|PRICE SHOES|\bROPA\b|BOUTIQUE|CUIDADO CON EL PERRO/],
  ['Casa',/HOME ?DEPOT|IKEA|\bGAIA\b|FERRET|TLAPAL|MUEBL|\bCOMEX\b|PINTUR|ELEKTRA|MINISO|WALDO|TINTOR|LAVAND/]];
export const categoria=t=>{const s=plano(t);if(/UBER ?\*? ?EATS|DIDI ?\*? ?FOOD/.test(s))return'Comida';if(/OXXO GAS|GAS OXXO/.test(s))return'Transporte';if(/PRIME VIDEO/.test(s))return'Diversión';if(/^(INTERES|COMISION|ANUALIDAD|IVA\b|I\.V\.A)/.test(s))return'Otros';return(GIRO.find(g=>g[1].test(s))||['Otros'])[0]};
// Quita de la descripción lo que no dice nada: terminal, RFC, referencias, tipo de cambio.
export function limpia(t){
  const o=t.trim();let s=o.replace(/;?\s*(TARJETA|TARJ\.?)\s+(DIGITAL|F[IÍ]SICA|VIRTUAL|TITULAR).*$/i,'').replace(/\*{3,}\s?\d{3,4}/g,' ')
    .replace(/\s(USD|EUR|DLLS|MONEDA EXTRANJERA)\b.*$|\s(T\.?C\.?|TIPO DE CAMBIO)[\s:$]*\d.*$/i,'').replace(/\b(RFC|REF|REFERENCIA|AUT|AUTORIZACI[OÓ]N|FOLIO)\b[.:\s]*[A-Z0-9]*\d[A-Z0-9]*/gi,' ').replace(/\b[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}\b/gi,' ')
    .replace(/^\s*(MERPAGO|MERCADO ?PAGO|MP|CLIP( MX)?|PAYPAL|SQ|SUMUP|ZETTLE|IZ|BPG|CONEKTA|STRIPE|PAYU|OPENPAY|DLO|EBANX|KUSHKI|TST|SP|GETNET|NETPAY|BILLPOCKET)\s?\*\s?/i,'').replace(/\b(?=[A-Z0-9]*\d)[A-Z0-9]{9,}\b|\b\d{5,}\b/gi,' ').replace(/\b(SUC|TDA|SUCURSAL|TIENDA)\b\.?\s*#?\d+/gi,' ').replace(/\s\d{3,}(?=\s|$)/g,' ')
    .replace(/[*_|;]+/g,' ').replace(/\s+(MEX|MX|CDMX|MEXICO)\s*$/i,'').replace(/^[\s.,:\-+#$]+|[\s.,:\-+#$]+$/g,'').replace(/\s+/g,' ').trim();
  if((s.match(/\p{L}/gu)||[]).length<2)s=o.replace(/\s+/g,' ');
  return titulo(s).slice(0,60)}

// Junta los pedazos de texto de un PDF en palabras y columnas.
export function celdas(items){
  const o=[],L=[];
  for(const c of[...items].filter(c=>c.t.trim()&&c.h>0).sort((a,b)=>a.y-b.y)){const l=L.at(-1);l&&c.y-l[0].y<.4*Math.min(l[0].h,c.h)?l.push(c):L.push([c])}
  for(const l of L){let u=null;for(const c of l.sort((a,b)=>a.x-a.w/2-(b.x-b.w/2))){
    const gap=u?c.x-c.w/2-(u.x+u.w/2):0;
    if(u&&gap<.7*c.h&&gap>-.5*c.h){const i=u.x-u.w/2,f=Math.max(u.x+u.w/2,c.x+c.w/2);u.t+=(gap>.12*c.h&&!/\s$/.test(u.t)&&!/^\s/.test(c.t)?' ':'')+c.t;u.w=f-i;u.x=(i+f)/2;u.h=Math.max(u.h,c.h)}
    else o.push(u={...c})}}
  return o}

const COL=[['saldo',/^SALDOS?( (OPERACION|LIQUIDACION|FINAL))?$|^(OPERACION|LIQUIDACION)$/],['abono',/^(MONTO DEL? )?(ABONOS?|DEPOSITOS?|ENTRADAS?)( ?\/ ?(ABONOS?|DEPOSITOS?))?$/],['cargo',/^(MONTO DEL? )?(CARGOS?|RETIROS?|SALIDAS?)( ?\/ ?(CARGOS?|RETIROS?))?$/]];
const REG=/^\W*(CARGOS,? ?(COMPRAS|ABONOS)|COMPRAS,? ?CARGOS).*(REGULARES|NO A MESES)/,MSI=/COMPRAS Y CARGOS DIFERIDOS|DIFERIDOS A MESES/,FIN=/^\W*(CARGOS (NO RECONOCIDOS|OBJETADOS)|ATENCION DE QUEJAS|NOTAS? ACLARATORIA|GLOSARIO|DISTRIBUCION DE (TU|SU) ULTIMO|RESUMEN DE|NIVEL DE USO|INDICADORES)/;
// En una foto torcida, un monto puede quedar en su propio renglón, junto al que le toca.
function pega(R){
  for(let i=R.length-1;i>=0;i--){const r=R[i];if(!/^[^A-Z]*$/.test(r.s)||fecha(r.s.trim(),'2099-12-31')||dinero(r.s).length!==1)continue;
    const v=[i-1,i+1].map(j=>R[j]).filter(q=>q&&q.n===r.n&&/[A-Z]{3}/.test(q.s)&&!dinero(q.s).length&&Math.abs(q.y-r.y)<.9*Math.max(q.h,r.h)).sort((a,b)=>Math.abs(a.y-r.y)-Math.abs(b.y-r.y))[0];
    if(v){v.t+=' '+r.t.trim();v.s+=' '+r.s.trim();v.cs=[...v.cs,...r.cs];R.splice(i,1)}}}
// `paginas` es una lista de páginas; cada una, sus textos con posición. `hoy` va como AAAA-MM-DD.
export function movimientos(paginas,hoy){
  const R=paginas.flatMap((p,n)=>renglones(p).map(r=>{const t=cifras(r.t.normalize('NFC').replace(/\s+/g,' '));return{...r,n,t,s:plano(t)}}));
  pega(R);const todo=R.map(r=>r.s).join('\n');
  // El dato va después del rótulo o en los renglones de abajo.
  const tras=(re,f,n=1)=>{for(let i=0;i<R.length;i++){const m=re.exec(R[i].s);if(!m)continue;
      for(let j=0;j<=n;j++){const s=j?R[i+j]?.s:R[i].s.slice(m.index+m[0].length),v=s&&f(s);if(v)return v}}return null};
  const f=s=>fecha(s,hoy,false)?.f,cuanto=s=>dinero(s)[0]?.c,ayerNo=s=>{const m=/\bAL\s+(?=\d)/.exec(s),v=m&&fecha(s.slice(m.index+m[0].length),hoy);return v?.f};
  const credito=/PAGO (PARA NO GENERAR|MINIMO)|LIMITE DE CREDITO|CREDITO DISPONIBLE/.test(todo)||!/\bRETIROS?\b|SALDO PROMEDIO|CLABE|CHEQUES|\bNOMINA\b/.test(todo);
  let corte=tras(/FECHA DE CORTE/,f)||tras(/PERIODO/,ayerNo)||null;if(corte>hoy)corte=null;
  const limite=tras(/FECHA LIMITE( DE)? PAGO/,s=>fecha(s,(+hoy.slice(0,4)+1)+hoy.slice(4),false)?.f)||null,pago=tras(/PAGO PARA NO GENERAR INTERESES/,cuanto,2)||null,top=corte||hoy;
  const hayReg=R.some(r=>REG.test(r.s)),M=[],tot={cargo:0,abono:0,hayC:false,hayA:false};let sec='',cols=null,tarjeta='',sin=0,ult=null;
  for(const r of R){
    const s=r.s;
    if(REG.test(s)){sec='reg';ult=null;continue}if(MSI.test(s)&&!dinero(s).length){sec='msi';ult=null;continue}if(FIN.test(s)){sec='';ult=null;continue}
    const tj=/\b(TITULAR|ADICIONAL|DIGITAL|FISICA)\b.*?(\d{4})\s*$/.exec(s);if(tj&&!dinero(s).length&&!fecha(s,top)){tarjeta=tj[2];ult=null;continue}
    if(/TOTAL (DE )?(CARGOS|ABONOS)/.test(s)){ult=null;if(!hayReg||sec==='reg')for(const m of s.matchAll(/TOTAL (?:DE )?(CARGO|ABONO)S?(.*?)(?=TOTAL|$)/g)){const v=dinero(m[2]).at(-1),k=m[1].toLowerCase();if(v){tot[k]+=v.c;tot[k==='cargo'?'hayC':'hayA']=true}}continue}
    const cs=r.cs.map(c=>{const k=COL.find(k=>k[1].test(plano(c.t).trim()));return k&&{k:k[0],x:c.x,d:c.x+c.w/2}}).filter(Boolean);
    if(cs.some(c=>c.k==='cargo')&&cs.some(c=>c.k==='abono')){cols=cs;ult=null;continue}
    const ini=/^[^A-Z\d]*/.exec(s)[0].length,f1=fecha(s.slice(ini),top);
    if(!f1){ // Renglón que continúa la descripción de arriba.
      if(ult&&(r.n!==ult.n||r.y-ult.y>3*r.h))ult=null;
      if(ult&&!ult.concepto&&!dinero(s).length&&/[A-Z]{3}/.test(s))ult.concepto=r.t.trim();
      continue}
    ult=null;if(hayReg&&!sec)continue;
    let a=ini+f1.fin;const sp=/^[\s|]*/.exec(s.slice(a))[0].length,f2=fecha(s.slice(a+sp),top);if(f2)a+=sp+f2.fin;
    const cola=s.slice(a),ds=dinero(cola);if(f1.f>hoy||/^\s*(AL?|HASTA)\s+(EL\s)?\d/.test(cola))continue;
    if(!ds.length){if((sec||cols)&&/[A-Z]{3}/.test(cola))sin++;continue}
    const texto=i=>r.t.slice(a,a+i).replace(/^[\s|.:-]+|[\s|:$+-]+$/g,'').trim(),b={fecha:f1.f,concepto:texto(ds[0].i),n:r.n,y:r.y,...(tarjeta?{tarjeta}:{})};
    const cuo=/(?<![\d.,$])(\d{1,2})\s?(?:DE|\/)\s?(\d{1,2})(?![\d.,\/])/.exec(cola.slice(ds[0].fin));
    if(cuo&&+cuo[2]>1&&+cuo[1]<=+cuo[2]&&(sec==='msi'||ds.length>1)){M.push(ult={...b,centavos:ds[0].c,tipo:'cargo',meses:+cuo[2],van:+cuo[1]});continue}
    if(sec==='msi'){ // En una foto se puede perder el número de pago: se calcula con lo que falta.
      const de=/\bDE\s?(\d{1,2})(?![\d.,])/.exec(cola.slice(ds[0].fin)),x=ds.length>2&&ds[2].c?Math.round((ds[0].c-ds[1].c)/ds[2].c):0;
      if(de&&+de[1]>1&&ds.length>1)M.push(ult={...b,centavos:ds[0].c,tipo:'cargo',meses:+de[1],...(x>0&&x<=+de[1]?{van:x}:{})});else sin++;
      continue}
    let v=null,tipo='';
    if(cols&&sec!=='reg'){ // Cargos y abonos en columnas separadas.
      const dist=(q,c)=>Math.min(Math.abs(q.d-c.x-c.w/2),Math.abs(q.x-c.x));
      for(const c of r.cs){const d=dinero(plano(cifras(c.t))).at(-1);if(!d||v)continue;const k=cols.reduce((p,q)=>dist(q,c)<dist(p,c)?q:p).k;if(k!=='saldo'){v=d;tipo=k}}
      if(!v)continue;
    }else{const ext=/\b(USD|EUR|DLLS?|T\.?C\.?)\b/.test(cola);v=ds.length>1&&!ext&&!sec?ds[0]:ds.at(-1);b.concepto=texto((ext?ds[0]:v).i);
      tipo=v.neg?'abono':v.pos?'cargo':ABONO.test(plano(b.concepto))?'abono':'cargo'}
    if(!v.c)continue;
    M.push(ult={...b,centavos:v.c,tipo})}
  const suma=k=>M.reduce((t,m)=>t+(m.tipo===k&&!m.meses?m.centavos:0),0),lc=suma('cargo'),la=suma('abono');
  return{credito,corte:corte||M.reduce((a,m)=>m.fecha>a?m.fecha:a,'')||null,corteLeido:!!corte,limite,pago,sin,
    cuadra:tot.hayC?lc===tot.cargo&&(!tot.hayA||la===tot.abono):null,total:tot,leido:{cargo:lc,abono:la},
    movs:M.map(({n,y,concepto,...m})=>{const p=plano(concepto),q=/(?<!\d)(\d{1,2})\s?(?:DE|\/)\s?(\d{1,2})(?!\d)/.exec(p);
      return{...m,concepto:limpia(concepto)||(m.tipo==='abono'?'Abono':'Sin descripción'),cat:categoria(concepto),
        // La mensualidad suelta de una compra a meses que quizá ya está anotada completa.
        ...(m.tipo==='cargo'&&!m.meses&&(q&&+q[2]>1&&+q[1]<=+q[2]&&/MES|MSI|MENS|DIF|PARC/.test(p)||/MENSUALIDAD/.test(p))?{cuota:true}:{}),
        que:/PAGO.*(TARJETA|\bTDC\b|CREDITO)|\bTDC\b/.test(p)?'tarjeta':/CAJERO|DISPOSICION|RETIRO/.test(p)?'efectivo':/SPEI|TRANSFER|TRASPASO/.test(p)?'spei':''}})}}
