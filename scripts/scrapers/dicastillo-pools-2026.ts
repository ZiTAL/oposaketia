import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='dicastillo-pools-2026';
export const PAGE='https://www.dicastillo.es/contratacion-de-limpieza-para-piscinas-2026/';
// These one-page municipal notices are scans. Their content was read visually
// and each exact PDF is pinned by digest.
export const NOTICES=[
  {key:'limpieza',label:'BANDO LIMPIEZA PISCINAS',url:'https://www.dicastillo.es/wp-content/uploads/sites/93/2026/03/BANDO-LIMPIEZA-PISCINAS.pdf',sha256:'28e61024b7baaee636981cbcaed0cbc8c167330d0c9177ec958cd79301cc98de',title:'Limpieza de piscinas municipales · verano 2026',places:1,registration:'2026-04-30'},
  {key:'conserjes',label:'BANDO CONSERJES PISCINAS',url:'https://www.dicastillo.es/wp-content/uploads/sites/93/2026/03/BANDO-CONSERJES-PISCINAS.pdf',sha256:'b29b04ae9a8ac678900e744e7d5d17c307f2205055da53954e7e058dd52fa304',title:'Dos conserjes de piscinas municipales · verano 2026',places:2,registration:'2026-05-07'},
  {key:'socorristas',label:'BANDO SOCORRISTAS',url:'https://www.dicastillo.es/wp-content/uploads/sites/93/2026/04/bando.pdf',sha256:'a1c06c64925914822bb9389df60df58c0314716fdaaf2a54bc382a9f298e8b2c',title:'Dos socorristas de piscinas municipales · verano 2026',places:2,registration:'2026-05-05'},
] as const;

export function parseDicastilloPools2026(html:string,digests:readonly string[],now:string):Call[]{
  const $=load(html),article=$('article').first();
  const body=clean(article.text());
  const links=article.find('a[href]').toArray().map(node=>({
    label:clean($(node).text()),
    url:new URL($(node).attr('href')!.replace(/^http:/,'https:'),PAGE).href,
  }));
  if(clean(article.find('h1,h2').first().text())!=='Piscinas Dicastillo 2026'
    ||!body.includes('El Ayuntamiento de Dicastillo va a proceder a la contratación temporal de personal para las Piscinas municipales')
    ||!body.includes('desde 05 de junio a 6 de Septiembre')
    ||digests.length!==NOTICES.length
    ||NOTICES.some((notice,index)=>digests[index]!==notice.sha256||!links.some(link=>link.label===notice.label&&link.url===notice.url)))
    throw new Error('Dicastillo 2026 pool notices changed; review required');
  return NOTICES.map((notice,index)=>{
    const call=baseCall(SOURCE,PAGE,now,'Navarra');
    call.id=stableId(SOURCE,notice.key);
    call.title=notice.title;call.organization='Ayuntamiento de Dicastillo';
    call.location='Dicastillo';call.province='Navarra';call.category='Servicios';
    call.places=notice.places;call.group='Sin clasificar';
    call.educationText='El bando no especifica una titulación académica.';
    call.acceptedQualifications=[];call.language=null;call.languageStatus='unknown';
    call.deadline=null;call.status='Cerrada';call.topics=[];call.syllabusUrl=null;
    call.requirements=[`Inscripción previa al ${notice.registration} en el Servicio Navarro de Empleo en la categoría de ${notice.key==='limpieza'?'limpieza':notice.key==='conserjes'?'conserje':'socorrista de piscina'}.`];
    call.description=`Contratación temporal para las piscinas municipales del 05/06 al 06/09/2026. El bando pide inscripción previa en el Servicio Navarro de Empleo, pero no publica un plazo de solicitud al Ayuntamiento. No publica titulación académica ni temario. Sólo se cubre este bando histórico; no se infieren vacantes actuales.`;
    call.documents=[{title:`Bando municipal firmado · ${notice.title}`,url:notice.url,kind:'bases',checkedAt:now,sha256:digests[index]}];
    call.sourceHash=hash(body+digests[index]);
    return callSchema.parse(call);
  });
}

export async function scrapeDicastilloPools2026(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(PAGE);
  const digests:string[]=[];
  for(const notice of NOTICES){
    const pdf=await client.get(notice.url);
    if(!pdf.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Dicastillo notice is not a PDF');
    digests.push(hash(pdf.body));
  }
  return parseDicastilloPools2026(html,digests,now);
}
