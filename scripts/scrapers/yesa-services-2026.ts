import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,stableId} from './shared';

export const YESA_BASES='https://bon.navarra.es/es/anuncio/-/texto/2026/57/56';

export function parseYesaServices2026(html:string,now:string):Call{
  const $=load(html);
  const paragraphs=$('p').toArray().map(node=>clean($(node).text())).filter(Boolean);
  const text=paragraphs.join(' ');
  const annex=paragraphs.indexOf('ANEXO II.–TEMARIO');
  const topics=annex<0?[]:paragraphs.slice(annex+1).filter(value=>/^Tema\s+\d+\.–/.test(value));
  const numbers=topics.map(value=>Number(value.match(/^Tema\s+(\d+)/)?.[1]));
  const education='Graduado en ESO, Graduado Escolar, Formación Profesional de Grado Medio o equivalente';
  if(clean($('p.a-denominacion').first().text())!=='YESA'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 57 - 20 de marzo de 2026')
    ||!text.includes('Ayuntamiento de Yesa aprobó las bases de la convocatoria mediante concurso-oposición de una plaza de servicios múltiples')
    ||!text.includes('en régimen funcionarial, de una plaza de peón de servicios múltiples, de la brigada municipal, nivel D, a jornada completa')
    ||!text.includes(education)
    ||!text.includes('f) Hallarse en posesión del carnet de conducir clase B.')
    ||!text.includes('dentro del plazo de 20 días naturales, contados a partir del siguiente de la publicación de la convocatoria en el Boletín Oficial de Navarra')
    ||!paragraphs.includes('Código del anuncio: L2603114')
    ||numbers.join(',')!==Array.from({length:15},(_,i)=>i+1).join(','))
    throw new Error('Yesako 2026ko deialdia edo oinarriak aldatu dira');

  const call=baseCall('yesa-services-2026',YESA_BASES,now,'Navarra');
  call.id=stableId('yesa-services-2026','2026-57-56');
  call.title='Peón/a de servicios múltiples';
  call.organization='Ayuntamiento de Yesa';call.location='Yesa';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText=education+'.';call.acceptedQualifications=educationIds(education);
  call.requirements=[call.educationText,'Carnet de conducir clase B.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de una plaza funcionarial a jornada completa. El BON 57/2026 fija 20 días naturales desde el día siguiente a su publicación para solicitar; el plazo histórico está cerrado y no se calcula un último día absoluto. Las personas aprobadas sin plaza forman una bolsa. Cobertura exclusiva de este proceso.';
  call.topics=topics;call.syllabusUrl=YESA_BASES;call.sourceHash=hash(html);
  call.documents=[{title:'BON 2026/57/56 · convocatoria, bases y 15 temas',url:YESA_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeYesaServices2026(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseYesaServices2026(await client.text(YESA_BASES),now)];
}
