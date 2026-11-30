import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const ETXALAR_NOTICE='https://www.etxalar.eus/udalak-garbitzailearen-lanpostua-betetzeko-deialdiaren-iragarkia-argitaratu-du/';
export const ETXALAR_BASES='https://bon.navarra.es/es/anuncio/-/texto/2025/171/17';

export function parseEtxalarCleaner(noticeHtml:string,basesHtml:string,now:string):Call{
  const notice=load(noticeHtml),bon=load(basesHtml);
  const noticeText=clean(notice('article').first().text());
  const issuer=clean(bon('p.a-denominacion').first().text());
  const paragraphs=bon('p[class^="foral-"]').toArray().map(node=>clean(bon(node).text())).filter(Boolean);
  const body=paragraphs.join('\n');
  const start=paragraphs.indexOf('ANEXO II.–TEMARIO');
  const topics:string[]=[];
  let section='';
  for(const line of paragraphs.slice(start+1)){
    if(line==='Temario administrativo.'||line==='Temario profesional.')section=line;
    else if(/^\d+\.\s*[–-]/.test(line))topics.push(`${section} ${line}`);
  }
  if(!noticeText.includes('garbitzailearen lanpostua betetzeko deialdiaren iragarkia')
    ||!noticeText.includes('2025-9-29a')
    ||!noticeText.includes('bon.navarra.es/eu/iragarkia/-/texto/2025/171/17')
    ||issuer!=='ETXALAR'
    ||!clean(bon('h2').first().text()).includes('28 de agosto de 2025')
    ||!body.includes('una plaza de empleado/a de limpieza al servicio del Ayuntamiento de Etxalar, en régimen laboral fijo y a jornada completa')
    ||!body.includes('título de Graduado Escolar, Formación Profesional de primer grado o equivalente')
    ||!body.includes('perfil lingüístico exigido será el de B1 (oral y escrito)')
    ||!body.includes('Hallarse en posesión de carnet de conducir clase B')
    ||!body.includes('plazo de 30 días naturales contados desde el día siguiente a la publicación')
    ||start<0||topics.length!==12||!topics[11].includes('Aspectos ecológicos en la limpieza. Retirada y recogida selectiva de residuos'))
    throw new Error('Etxalarko garbitzailearen udal-iragarkia edo BONeko oinarriak aldatu dira');

  const call=baseCall('etxalar-cleaner-2025',ETXALAR_NOTICE,now,'Navarra');
  call.id=stableId('etxalar-cleaner-2025','2025-171-17-limpieza');
  call.title='Empleado/a de limpieza';call.organization='Ayuntamiento de Etxalar';
  call.location='Etxalar';call.province='Navarra';call.category='Servicios';call.group='D';call.places=1;
  call.educationText='Graduado Escolar, FP de primer grado o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.language={name:'euskera',level:'B1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Euskera B1 oral y escrito.','Permiso de conducir B.'];
  call.deadline='2025-09-29';call.status='Cerrada';
  call.description='Plaza laboral fija a jornada completa por concurso-oposición y relación para posibles sustituciones. El plazo municipal publicado terminó el 29/09/2025. El anexo II contiene cuatro temas administrativos y ocho profesionales.';
  call.topics=topics;call.syllabusUrl=ETXALAR_BASES;
  call.sourceHash=hash(noticeHtml+basesHtml);
  call.documents=[{title:'BON 2025/171/17 · convocatoria, bases y anexo II',url:ETXALAR_BASES,kind:'bases',checkedAt:now,sha256:hash(basesHtml)}];
  return callSchema.parse(call);
}

export async function scrapeEtxalarCleaner(client:OfficialClient,now:string):Promise<Call[]>{
  const notice=await client.text(ETXALAR_NOTICE);
  const bases=await client.text(ETXALAR_BASES);
  return [parseEtxalarCleaner(notice,bases,now)];
}
