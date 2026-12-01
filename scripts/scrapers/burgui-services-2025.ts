import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const BURGUI_PAGE='https://www.burgui.es/noticias/puesto-de-alguacil-media-jornada/';
export const BURGUI_BASES='https://bon.navarra.es/es/anuncio/-/texto/2025/62/25';
export const BURGUI_LIST='https://bon.navarra.es/es/anuncio/-/texto/2025/90/27';
export const BURGUI_ACT='https://www.burgui.es/wp-content/uploads/2025/06/Acta-del-Tribunal-ESM-firmada-Burgui.pdf';

export function parseBurguiServices2025(page:string,bases:string,list:string,now:string):Call{
  const municipal=load(page),bon=load(bases),later=load(list);
  const pageText=clean(municipal('body').text());
  const paragraphs=bon('p[class^="foral-"]').toArray().map(node=>clean(bon(node).text()));
  const text=paragraphs.join(' '),annex=paragraphs.indexOf('ANEXO II.–TEMARIO');
  const topics:string[]=[];
  if(annex>=0)for(const item of paragraphs.slice(annex+1)){
    if(/^Tema \d+\.[–-]/.test(item))topics.push(item);
    else if(topics.length)topics[topics.length-1]+=' '+item;
  }
  const numbers=topics.map(item=>Number(item.match(/^Tema (\d+)\./)?.[1]));
  if(clean(municipal('h2').first().text())!=='Puesto de alguacil, media jornada'
    ||!pageText.includes('empleado de Servicios Múltiples')
    ||!municipal(`a[href="${BURGUI_ACT}"]`).length
    ||clean(bon('p.a-denominacion').first().text())!=='BURGUI'
    ||!clean(bon('h2').first().text()).includes('BOLETÍN Nº 62 - 27 de marzo de 2025')
    ||!text.includes('Ayuntamiento de Burgui / Burgi')
    ||!text.includes('un puesto de trabajo a jornada parcial de empleado/a de servicios múltiples, en régimen laboral fijo')
    ||!text.includes('Graduado Escolar, Graduado en ESO, Formación Profesional de primer grado o equivalente')
    ||!text.includes('permiso de conducir de la clase B1')
    ||!text.includes('15 días naturales, contados a partir del día siguiente de la publicación')
    ||numbers.join(',')!==Array.from({length:12},(_,i)=>i+1).join(',')
    ||clean(later('p.a-denominacion').first().text())!=='BURGUI'
    ||!clean(later('body').text()).includes('una vez finalizado el plazo para la presentación de solicitudes')
    ||!clean(later('body').text()).includes('16 de junio de 2025'))
    throw new Error('Burgiko 2025eko deialdia edo oinarriak aldatu dira');

  const call=baseCall('burgui-services-2025',BURGUI_BASES,now,'Navarra');
  call.id=stableId('burgui-services-2025','2025-62-25');
  call.title='Empleado/a de servicios múltiples · media jornada';
  call.organization='Ayuntamiento de Burgui / Burgi';call.location='Burgui';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText='Graduado Escolar, Graduado en ESO, Formación Profesional de primer grado o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[call.educationText,'Permiso de conducir clase B1, según las bases.'];
  call.language=null;call.languageStatus='unknown';call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de una plaza laboral fija al 50 % y relación de aspirantes para contratación temporal. Las bases publicadas en el BON 62/2025 establecen 15 días naturales para solicitudes; no se calcula una fecha absoluta. El BON 90/2025 confirma que terminó la admisión y convocó el examen. El euskera se valora como mérito, no como requisito. La página municipal publica un acta del tribunal. Proceso histórico; no implica admisión abierta.';
  call.topics=topics;call.syllabusUrl=BURGUI_BASES;call.sourceHash=hash(page+bases+list);
  call.documents=[{title:'BON 2025/62/25 · convocatoria, bases y 12 temas',url:BURGUI_BASES,kind:'bases',checkedAt:now,sha256:hash(bases)}];
  return callSchema.parse(call);
}

export async function scrapeBurguiServices2025(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseBurguiServices2025(await client.text(BURGUI_PAGE),await client.text(BURGUI_BASES),await client.text(BURGUI_LIST),now)];
}
