import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const BAKAIKU_BASES='https://bon.navarra.es/es/anuncio/-/texto/2023/249/9';

export function parseBakaikuServices2023(html:string,now:string):Call{
  const $=load(html);
  const issuer=clean($('p.a-denominacion').first().text());
  const title=clean($('p.a-titulo').first().text());
  const header=$('h2').toArray().map(node=>clean($(node).text())).find(value=>value.startsWith('BOLETÍN Nº'))??'';
  const items=$('p[class^="foral-"]').toArray().map(node=>clean($(node).text())).filter(Boolean);
  const start=items.indexOf('ANEXO II.–TEMARIO');
  const topics=start<0?[]:items.slice(start+1).filter(item=>/^Tema \d{1,2}\.\s*[–-]/.test(item));
  if(issuer!=='BAKAIKU'
    ||!title.startsWith('Convocatoria para la contratación de un puesto de trabajo de servicios múltiples')
    ||!header.includes('249 - 30 de noviembre de 2023')
    ||!items.some(item=>item.includes('al servicio del Ayuntamiento de Bakaiku')&&item.includes('concurso-oposición'))
    ||!items.some(item=>item.includes('Graduado Escolar, Formación Profesional de Primer Grado o equivalente'))
    ||!items.some(item=>item.includes('permiso de conducir vehículos de la clase B'))
    ||!items.some(item=>item.includes('nivel de conocimiento exigido será el calificado como B2'))
    ||!items.some(item=>item.includes('plazo de 30 días naturales a partir del siguiente al de la publicación'))
    ||topics.length!==15
    ||topics.some((topic,i)=>!topic.startsWith(`Tema ${i+1}.`))
    ||!topics[14].includes('Bakaiku'))throw new Error('Bakaikuko zerbitzu anitzeko BONeko oinarriak edo 15 gaiak aldatu dira');

  const call=baseCall('bakaiku-services-2023',BAKAIKU_BASES,now,'Navarra');
  call.id=stableId('bakaiku-services-2023','2023-249-9-servicios-multiples');
  call.title='Empleado/a de servicios múltiples · contratación temporal';
  call.organization='Ayuntamiento de Bakaiku';call.location='Bakaiku';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText='Graduado Escolar, Formación Profesional de Primer Grado o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.requirements=[call.educationText,'Permiso de conducir de clase B.','Euskera B2, acreditado o mediante prueba de nivel.'];
  call.description='Convocatoria histórica para contratación temporal y lista de sustituciones mediante concurso-oposición. Las bases publican 30 días naturales desde el día siguiente al BON; no se fija aquí una fecha absoluta. Las bases contradicen entre sí la jornada (media jornada y 100 %), por lo que no se indica una duración de jornada.';
  call.topics=topics;call.syllabusUrl=BAKAIKU_BASES;call.sourceHash=hash(html);
  call.documents=[{title:'BON 2023/249/9 · convocatoria, bases y 15 temas',url:BAKAIKU_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeBakaikuServices2023(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseBakaikuServices2023(await client.text(BAKAIKU_BASES),now)];
}
