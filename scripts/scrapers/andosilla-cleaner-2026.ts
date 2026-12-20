import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='andosilla-cleaner-2026';
export const PAGE='https://andosilla.net/oposicion-de-una-plaza-de-limpiador-de-edificios-en-andosilla/';
export const DOCUMENT='https://andosilla.net/wp-content/uploads/2026/07/Oposicion-de-una-plaza-de-limpiadora-de-edificios-en-regimen-laboral-fijo-mediante-contrato-de-relevo.pdf';
export const DOCUMENT_SHA256='10abda4df23cc9319bb8ed38b9fd735d924b281765c7821e790d53d377f08440';
export const BON='https://bon.navarra.es/es/anuncio/-/texto/2026/139/30';

export function parseAndosillaCleaner2026(html:string,bonHtml:string,digest:string,now:string):Call{
  const $=load(html);
  const article=$('article').first();
  const heading=clean($('h1').first().text());
  const body=clean(article.text());
  const linked=article.find('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===DOCUMENT);
  const bon=load(bonHtml),bonText=clean(bon.text());
  const annex=bon('p').filter((_,element)=>clean(bon(element).text())==='ANEXO II.–TEMARIO').first();
  const topics=annex.nextAll('p').toArray().map(element=>clean(bon(element).text())).filter(text=>/^\d+\.\s*[–-]/.test(text)).slice(0,8);
  if(heading!=='Oposición de una plaza de limpiador/a de edificios en Andosilla'
    ||!body.includes('Oposición de una plaza de limpiador/a de edificios en régimen laboral fijo mediante contrato de relevo en Andosilla')
    ||!linked||digest!==DOCUMENT_SHA256
    ||!bonText.includes('BOLETÍN Nº 139 - 17 de julio de 2026')
    ||!bonText.includes('Oposición de una plaza de limpiador/a de edificios en régimen laboral fijo mediante contrato de relevo')
    ||!bonText.includes('título de certificado de escolaridad o título declarado equivalente')
    ||!bonText.includes('plazo de treinta días hábiles contados a partir del siguiente al de la publicación de esta convocatoria')
    ||topics.length!==8||topics.some((topic,index)=>!topic.startsWith(`${index+1}.–`)))
    throw new Error('Andosillako 2026ko garbitzaile-deialdia edo dokumentua aldatu da');

  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'2026-limpiador-edificios');
  call.title='Limpiador/a de edificios · contrato de relevo';
  call.organization='Ayuntamiento de Andosilla';call.location='Andosilla';call.province='Navarra';
  call.category='Servicios';call.places=1;
  call.group='E';
  call.educationText='Certificado de escolaridad o título declarado equivalente.';
  call.requirements=[call.educationText];
  call.status='Cerrada';
  call.description='Convocatoria histórica del BON 139/2026 para una plaza en turno libre, nivel E y régimen laboral fijo mediante contrato de relevo. Las bases fijan treinta días hábiles desde el día siguiente a su publicación; no se calcula una fecha absoluta. El PDF municipal está escaneado y el texto se comprueba en el BON. Esta ficha no acredita vacantes actuales ni cubre otras convocatorias de Andosilla.';
  call.topics=topics;call.syllabusUrl=BON;
  call.documents=[{title:'Convocatoria y bases · copia municipal del BON 139/2026',url:DOCUMENT,kind:'bases',checkedAt:now,sha256:digest},{title:'Anuncio original y temario · BON 139/2026',url:BON,kind:'bases',checkedAt:now,sha256:hash(bonHtml)}];
  call.sourceHash=hash(html+bonHtml+digest);
  return callSchema.parse(call);
}

export async function scrapeAndosillaCleaner2026(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(PAGE);
  const bonHtml=await client.text(BON);
  const pdf=await client.get(DOCUMENT);
  if(!pdf.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Andosillako dokumentua ez da PDF bat');
  return [parseAndosillaCleaner2026(html,bonHtml,hash(pdf.body),now)];
}
