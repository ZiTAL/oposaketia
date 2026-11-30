import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const GALAR_PAGE='https://www.cendeadegalar.es/noticias/convocatoria-empleado-servicios-multiples-especialidad-electricidad/';
export const GALAR_BON='https://bon.navarra.es/es/anuncio/-/texto/2025/251/30';

export function parseGalarElectricity2025(page:string,bon:string,now:string):Call{
  const municipal=load(page),bulletin=load(bon);
  const pageText=clean(municipal('body').text());
  const items=bulletin('p[class^="foral-"]').toArray().map(node=>clean(bulletin(node).text()));
  const text=items.join(' '),annex=items.indexOf('ANEXO II.–TEMARIO');
  const topics=annex<0?[]:items.slice(annex+1).filter(item=>/^Tema \d+\.[–-]/.test(item));
  const numbers=topics.map(item=>Number(item.match(/^Tema (\d+)\./)?.[1]));
  if(!pageText.includes('Convocatoria de plaza de empleado/a de servicios múltiples (especialidad electricidad) en el Ayuntamiento de Galar')
    ||!pageText.includes('09 de diciembre de 2025')
    ||clean(bulletin('p.a-denominacion').first().text())!=='GALAR'
    ||!clean(bulletin('h2').first().text()).includes('BOLETÍN Nº 251 - 18 de diciembre de 2025')
    ||!text.includes('Resolución número 73/2025, de 27 de noviembre')
    ||!text.includes('una plaza de empleado/a de servicios múltiples (especialidad electricidad), en régimen laboral, al servicio del Ayuntamiento de Galar, en la modalidad de contrato de relevo')
    ||!text.includes('retribuciones del nivel D')
    ||!text.includes('Graduado en ESO, Graduado Escolar, Formación Profesional de Grado Medio o equivalente')
    ||!text.includes('carnet de conducir vehículos de la clase B')
    ||!text.includes('20 días naturales contados desde el día siguiente a la publicación')
    ||numbers.join(',')!==Array.from({length:15},(_,i)=>i+1).join(','))
    throw new Error('Galarreko 2025eko elektrizitateko oinarriak aldatu dira');

  const call=baseCall('galar-electricity-2025',GALAR_BON,now,'Navarra');
  call.id=stableId('galar-electricity-2025','resolucion-73-2025');
  call.title='Empleado/a de servicios múltiples (especialidad electricidad)';
  call.organization='Ayuntamiento de Galar';call.location='Galar';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText='Graduado en ESO, Graduado Escolar, Formación Profesional de Grado Medio o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[call.educationText,'Permiso de conducir clase B.'];
  call.language=null;call.languageStatus='unknown';call.deadline=null;call.status='Cerrada';
  call.description='Plaza laboral fija mediante contrato de relevo y concurso-oposición. El BON de 18/12/2025 establece 20 días naturales para solicitudes desde el día siguiente; no se calcula el último día absoluto. El anexo II contiene 15 temas.';
  call.topics=topics;call.syllabusUrl=GALAR_BON;call.sourceHash=hash(page+bon);
  call.documents=[{title:'BON 251/2025 · convocatoria, bases y 15 temas',url:GALAR_BON,kind:'bases',checkedAt:now,sha256:hash(bon)}];
  return callSchema.parse(call);
}

export async function scrapeGalarElectricity2025(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseGalarElectricity2025(await client.text(GALAR_PAGE),await client.text(GALAR_BON),now)];
}
