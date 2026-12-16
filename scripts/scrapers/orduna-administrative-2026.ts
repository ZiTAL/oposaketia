import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='orduna-administrative-2026';
export const INDEX='https://www.urduna.com/es-ES/Ayuntamiento/Empleopublico/Paginas/ayuntamiento.aspx';
export const PAGE='https://www.urduna.com/es-ES/Ayuntamiento/Empleopublico/Paginas/administrativo.aspx';
export const BASES='https://www.urduna.com/es-ES/Ayuntamiento/Empleopublico/2026administrativo/01-bases.pdf';
export const NOTICE='https://www.urduna.com/es-ES/Ayuntamiento/Empleopublico/2026administrativo/02-convocatoria.pdf';
export const RESULTS='https://www.urduna.com/es-ES/Ayuntamiento/Empleopublico/2026administrativo/06-resultados-provisionales.pdf';
export const BASES_HASH='d1af26d5b3ad17bdf544e794603290f3b3d0240d6a7abfdc312fab850c0facf5';
export const NOTICE_HASH='53ebd3af7882f37307207d429f2df7592e3c89a0e65f2381b127a4d57f2a2d94';
export const RESULTS_HASH='41b35bb44df1224def5ab9c2fa1f6f8f3178b16495b4de4f14d83eea26d75fb9';

export function parseOrdunaAdministrative2026(indexHtml:string,html:string,basesText:string,basesHash:string,noticeText:string,noticeHash:string,resultsText:string,resultsHash:string,now:string):Call {
  const index=load(indexHtml),page=load(html);
  const listed=index('a[href]').toArray().some(node=>new URL(index(node).attr('href')!,INDEX).href===PAGE && /Administrativo\/a/i.test(clean(index(node).text())));
  const links=page('a[href]').toArray().map(node=>new URL(page(node).attr('href')!,PAGE).href);
  const laterResults=links.some(url=>/\/2026administrativo\/(?:0[7-9]|[1-9][0-9])[^/]*\.pdf(?:$|[?#])/i.test(url));
  const bases=clean(basesText),notice=clean(noticeText),results=clean(resultsText);
  if(!listed||laterResults||![BASES,NOTICE,RESULTS].every(url=>links.includes(url))
    ||basesHash!==BASES_HASH||noticeHash!==NOTICE_HASH||resultsHash!==RESULTS_HASH
    ||!bases.includes('REFUERZO ADMINISTRATIVO DEL ÁREA DE URBANISMO, OBRAS Y SERVICIOS')
    ||!bases.includes('Subgrupo C1')
    ||!bases.includes('Bachillerato o Formación Profesional de Grado Medio')
    ||!bases.includes('Perfil lingüístico C1C1 de euskera')
    ||!notice.includes('Plazo: 16/10/2026 a 26/10/2026')
    ||!notice.includes('cubrir con carácter interino un puesto de Administrativo')
    ||!results.includes('RESULTADOS PROVISIONALES DE LA ENTREVISTA Y PUNTUACIÓN TOTAL'))
    throw new Error('La convocatoria administrativa 2026 de Orduña requiere revisión');
  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'administrative-urbanism-2026');
  call.title='Administrativo/a de refuerzo de Urbanismo, Obras y Servicios (2026)';
  call.organization='Ayuntamiento de Orduña';call.location='Orduña';call.province='Bizkaia';
  call.category='Administración';call.group='C1';call.places=1;
  call.educationText='Bachillerato, FP de Grado Medio, Técnico en FP, Bachiller superior, FP2 o equivalente.';
  call.acceptedQualifications=[];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico C1 de euskera acreditado.'];
  call.deadline='2026-10-26';call.status='En curso';
  call.description='Selección de una persona funcionaria interina de refuerzo administrativo, mediante inscripción en Lanbide del 16 al 26 de octubre de 2026. La selección combina concurso de méritos y entrevista curricular; no hay temario de examen. Los resultados de la entrevista publicados son provisionales, por lo que no se infiere un nombramiento ni una vacante abierta. Esta ficha cubre sólo este proceso.';
  call.documents=[{title:'Bases municipales de la convocatoria',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},{title:'Anuncio de convocatoria',url:NOTICE,kind:'guia',checkedAt:now,sha256:noticeHash},{title:'Resultados provisionales de entrevista',url:RESULTS,kind:'calendario',checkedAt:now,sha256:resultsHash}];
  call.sourceHash=hash(basesHash+noticeHash+resultsHash);
  return callSchema.parse(call);
}

export async function scrapeOrdunaAdministrative2026(client:OfficialClient,now:string):Promise<Call[]> {
  const index=await client.text(INDEX),html=await client.text(PAGE);
  const bases=await pdfText(client,BASES,false),notice=await pdfText(client,NOTICE,false),results=await pdfText(client,RESULTS,false);
  return [parseOrdunaAdministrative2026(index,html,bases.text,bases.sha256,notice.text,notice.sha256,results.text,results.sha256,now)];
}
