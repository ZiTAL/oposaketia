import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='lezaun-services-2025';
export const LEZAUN_BASES='https://bon.navarra.es/es/anuncio/-/texto/2025/246/11';
export const LEZAUN_APPOINTMENT='https://bon.navarra.es/es/anuncio/-/texto/2026/52/26';
const EDUCATION='Graduado Escolar, Formación Profesional de primer grado o equivalente';

export function parseLezaunServices2025(basesHtml:string,appointmentHtml:string,now:string):Call{
  const bases=load(basesHtml),appointment=load(appointmentHtml);
  const legal=clean(bases('body').text()),final=clean(appointment('body').text());
  const topics=[...legal.matchAll(/Tema (\d{1,2})\.\s*[–-]\s*(.*?)(?=Tema \d{1,2}\.\s*[–-]|Código del anuncio:)/g)]
    .map(match=>({number:Number(match[1]),text:clean(match[2])}));
  if(clean(bases('p.a-denominacion').first().text())!=='LEZAUN'
    ||!clean(bases('h2').first().text()).includes('BOLETÍN Nº 246 - 11 de diciembre de 2025')
    ||!legal.includes('una plaza de empleado de servicios múltiples y enterrador al servicio del Ayuntamiento de Lezaun')
    ||!legal.includes('una plaza a jornada completa')
    ||!legal.includes('en la modalidad de contrato relevo')
    ||!legal.includes('correspondientes al nivel D')
    ||!legal.includes(EDUCATION)
    ||!legal.includes('Carnet de conducir tipo B')
    ||!legal.includes('20 días naturales, contados a partir del día siguiente al de la publicación')
    ||!legal.includes('ANEXO II.–TEMARIO')
    ||topics.length!==10||topics.some((topic,index)=>topic.number!==index+1)
    ||!topics[0].text.includes('El término municipal de Lezaun')
    ||!topics[9].text.includes('Conocimientos de jardinería y trabajos forestales')
    ||clean(appointment('p.a-denominacion').first().text())!=='LEZAUN'
    ||!clean(appointment('h2').first().text()).includes('BOLETÍN Nº 52 - 12 de marzo de 2026')
    ||!final.includes('cuya convocatoria fue publicada en el Boletín Oficial de Navarra número 246, de 11 de diciembre de 2025')
    ||!final.includes('acordó el nombramiento'))
    throw new Error('Lezaungo 2025eko oinarriak edo izendapena aldatu dira');

  const call=baseCall(SOURCE,LEZAUN_BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2025-246-11-services-enterrador');
  call.title='Empleado/a de servicios múltiples y enterrador/a · concurso-oposición 2025';
  call.organization='Ayuntamiento de Lezaun';call.location='Lezaun';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText=EDUCATION+'.';call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[call.educationText,'Permiso de conducir B.'];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Plaza laboral fija a jornada completa mediante contrato de relevo y concurso-oposición. Las bases del BON 246/2025 fijan 20 días naturales para solicitudes desde el día siguiente a su publicación; no se calcula el último día absoluto. El BON 52/2026 publica el nombramiento. También se prevé una lista de contratación temporal para aspirantes aprobados sin plaza.';
  call.topics=topics.map(topic=>topic.text);call.syllabusUrl=LEZAUN_BASES;
  call.sourceHash=hash(basesHtml+appointmentHtml);
  call.documents=[{title:'BON 2025/246/11 · convocatoria, bases y temario',url:LEZAUN_BASES,kind:'bases',checkedAt:now,sha256:hash(basesHtml)}];
  return callSchema.parse(call);
}

export async function scrapeLezaunServices2025(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await client.text(LEZAUN_BASES),appointment=await client.text(LEZAUN_APPOINTMENT);
  return [parseLezaunServices2025(bases,appointment,now)];
}
