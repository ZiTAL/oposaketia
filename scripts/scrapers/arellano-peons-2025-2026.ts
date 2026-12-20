import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='arellano-peons-2025-2026';
export const NOTICES=[
  {year:2025,page:'https://www.villadearellano.org/archives/3609',title:'Contratación extraordinaria de peones de servicios múltiples',document:'https://www.villadearellano.org/wp-content/uploads/2025/07/BANDO-OFERTA-PEONES_page-0001.jpg',sha256:'cda619bd3b53229094b8fe11932fae7a0de84f69964d434259d534f34fb4d85d'},
  {year:2026,page:'https://www.villadearellano.org/archives/3636',title:'CONTRATACIÓN DE PEÓN DE SERVICIOS MÚLTIPLES (MANTENIMIENTO DE EDIFICIOS Y ESPACIOS PUBLICOS)',document:'https://www.villadearellano.org/wp-content/uploads/2026/04/bando-contratacion.png',sha256:'eada53b0078e5af6d6b7b5ac622a84d6bb67aaefa6d0097e89fd669f454fb7e7'},
] as const;

export function parseArellanoNotice(year:typeof NOTICES[number]['year'],html:string,sha256:string,now:string):Call{
  const notice=NOTICES.find(row=>row.year===year)!;
  const $=load(html),article=$('article').first();
  const title=clean(article.find('h1').first().text());
  const links=article.find('a[href]').map((_,node)=>new URL($(node).attr('href')!,notice.page).href).get();
  if(title!==notice.title||!links.includes(notice.document)||sha256!==notice.sha256)
    throw new Error(`Arellano ${year}: municipal notice needs review`);

  const call=baseCall(SOURCE,notice.page,now,'Navarra');
  call.id=stableId(SOURCE,String(year));
  call.title=year===2025?'Peones de servicios múltiples · contratación temporal 2025':'Peón de servicios múltiples · contratación temporal 2026';
  call.organization='Ayuntamiento de Arellano';call.location='Arellano';call.province='Navarra';
  call.category='Servicios';call.places=year===2025?3:1;
  call.educationText='El bando no especifica una titulación académica.';call.acceptedQualifications=[];
  call.language=null;call.languageStatus='unknown';call.topics=[];call.syllabusUrl=null;
  call.deadline=null;call.status='Cerrada';
  call.requirements=year===2025
    ?['Inscripción anterior al 18/07/2025 en el Servicio Navarro de Empleo en la categoría de peón de servicios múltiples.']
    :['Inscripción anterior al 17/04/2026 en el Servicio Navarro de Empleo en la categoría de mantenedor de edificios y espacios públicos.'];
  call.description=year===2025
    ?'Bando municipal firmado el 04/07/2025: tres contrataciones temporales a jornada completa, una de dos semanas y dos de tres días. La selección se tramita mediante relación solicitada al Servicio Navarro de Empleo. La fecha de inscripción exigida ya pasó; no se publica plazo de solicitud, titulación ni temario. Solo se cubre este bando histórico.'
    :'Bando municipal firmado el 13/04/2026: una contratación temporal a jornada completa durante seis meses para mantenimiento de edificios y espacios públicos. La selección se tramita mediante relación solicitada al Servicio Navarro de Empleo. La fecha de inscripción exigida ya pasó; no se publica plazo de solicitud, titulación ni temario. Solo se cubre este bando histórico.';
  call.documents=[{title:`Ayuntamiento de Arellano · bando de contratación ${year}`,url:notice.document,kind:'bases',checkedAt:now,sha256:notice.sha256}];
  call.sourceHash=hash(html+notice.sha256);
  return callSchema.parse(call);
}

export async function scrapeArellanoPeons2025_2026(client:OfficialClient,now:string):Promise<Call[]>{
  const calls:Call[]=[];
  for(const notice of NOTICES){
    const html=await client.text(notice.page),document=await client.get(notice.document);
    const imageIsExpected=notice.year===2025?document.body.subarray(0,3).equals(Buffer.from([0xff,0xd8,0xff])):document.body.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    if(!imageIsExpected)throw new Error(`Arellano ${notice.year}: expected a signed image notice`);
    calls.push(parseArellanoNotice(notice.year,html,hash(document.body),now));
  }
  return calls;
}
