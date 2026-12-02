import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,stableId} from './shared';

export const YERRI_BASES='https://bon.navarra.es/es/anuncio/-/texto/2026/128/28';

export function parseYerriAnimador2026(html:string,now:string):Call{
  const $=load(html);
  const paragraphs=$('p').toArray().map(node=>clean($(node).text())).filter(Boolean);
  const heading=$('h2').toArray().map(node=>clean($(node).text())).find(value=>value.startsWith('BOLETÍN Nº'))??'';
  const annex=paragraphs.indexOf('ANEXO II.–TEMARIO');
  const topics=annex<0?[]:paragraphs.slice(annex+1).filter(value=>/^Tema\s+\d+\.–/.test(value));
  const numbers=topics.map(value=>Number(value.match(/^Tema\s+(\d+)/)?.[1]));
  if(clean($('p.a-denominacion').first().text())!=='VALLE DE YERRI'
    ||!heading.includes('128 - 2 de julio de 2026')
    ||!paragraphs.some(value=>value.includes('una plaza del puesto de trabajo de animador/a socio-cultural, de régimen funcionario y nivel C, al servicio del Ayuntamiento del Valle de Yerri / Deierri'))
    ||!paragraphs.some(value=>value.includes('La plaza vacante se distribuirá en el turno libre'))
    ||!paragraphs.some(value=>value.includes('título de Bachiller Superior, formación profesional de segundo grado, o título declarado equivalente'))
    ||!paragraphs.some(value=>value.includes('permiso de conducir vehículos de la clase B'))
    ||!paragraphs.some(value=>value.includes('veinte días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra'))
    ||!paragraphs.some(value=>value.includes('Euskera, hasta un máximo de 2,1 puntos'))
    ||!paragraphs.some(value=>value==='Código del anuncio: L2608936')
    ||numbers.join(',')!==Array.from({length:16},(_,i)=>i+1).join(','))
    throw new Error('Deierriko 2026ko deialdia edo oinarriak aldatu dira');

  const call=baseCall('yerri-animador-2026',YERRI_BASES,now,'Navarra');
  call.id=stableId('yerri-animador-2026','2026-128-28');
  call.title='Animador/a sociocultural';
  call.organization='Ayuntamiento del Valle de Yerri / Deierri';
  call.location='Valle de Yerri / Deierri';call.province='Navarra';
  call.category='Servicios';call.group='C';call.places=1;
  call.educationText='Bachiller Superior, formación profesional de segundo grado o título declarado equivalente.';
  call.acceptedQualifications=educationIds(call.educationText);
  call.requirements=[call.educationText,'Permiso de conducir de clase B.','Certificación negativa del Registro Central de Delincuentes Sexuales para el puesto con contacto habitual con menores.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de una plaza funcionarial de turno libre. El BON 128/2026 fija veinte días naturales desde el día siguiente a su publicación para solicitar; el plazo histórico está cerrado y no se calcula un último día absoluto. El euskera se valora como mérito, no como requisito. Cobertura exclusiva de este proceso.';
  call.topics=topics;call.syllabusUrl=YERRI_BASES;
  call.sourceHash=hash(html);
  call.documents=[{title:'BON 2026/128/28 · convocatoria, bases y 16 temas',url:YERRI_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeYerriAnimador2026(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseYerriAnimador2026(await client.text(YERRI_BASES),now)];
}
