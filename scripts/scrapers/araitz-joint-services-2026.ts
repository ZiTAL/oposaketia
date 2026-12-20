import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

export const ARAITZ_JOINT_PAGE='https://www.imotz.eus/convocatoria-para-la-elaboracion-de-una-lista-para-la-contratacion-de-personal-de-servicios-multiples-en-caso-de-permisos-y-otras-situaciones-al-servicio-de-los-ayuntamientos-de-araitz-atetz-basabur/';
export const ARAITZ_JOINT_BASES='https://www.imotz.eus/wp-content/uploads/2026/04/Convocatoria-lista-empleado-servicios-multiples-2026-1.pdf';
const BASES_HASH='e91022db99f08b924533782e08e4eb5163f4967e8a74816afaa1253d290ca91d';
const TITLE='Convocatoria para la elaboración de una lista para la contratación de personal de servicios múltiples en caso de permisos y otras situaciones al servicio de los Ayuntamientos de Araitz, Atetz, Basaburua e Imotz';

export function parseAraitzJointServices2026(page:string,bases:string,basesHash:string,now:string):Call{
  const $=load(page);
  const links=new Set($('a[href]').toArray().map(node=>new URL($(node).attr('href')!,ARAITZ_JOINT_PAGE).href));
  const body=clean(bases);
  if(clean($('h1').first().text())!==TITLE||!links.has(ARAITZ_JOINT_BASES)
    ||basesHash!==BASES_HASH
    ||!body.includes('los Ayuntamientos de Araitz, Atetz, Basaburua e Imotz')
    ||!body.includes('Esta lista dejará sin efecto la lista aprobada en diciembre de 2024')
    ||!body.includes('nivel D o C')
    ||!body.includes('Titulación mínima que permita el acceso a los puestos de nivel D o C')
    ||!body.includes('niveles de euskera incluidos en la plantilla orgánica de cada ayuntamiento')
    ||!body.includes('carnet de conducir clase B')
    ||!body.includes('20 días naturales contados a partir del día siguiente al de su publicación en el')
    ||!body.includes('En Basaburua, a 6 de marzo de 2026'))
    throw new Error('Araitz eta beste hiru udalen 2026ko deialdia edo oinarriak aldatu dira');

  const programme=bases.match(/ANEXO III[.\s–-]*TEMARIO\s*([\s\S]*?)En Basaburua, a 6 de marzo de 2026/i)?.[1]??'';
  const topics=programme.replace(/\f/g,'\n').split(/(?=^\d{1,2}\.\s)/m).map(clean).filter(topic=>/^\d{1,2}\.\s/.test(topic));
  if(topics.length!==12||topics.some((topic,i)=>!topic.startsWith(`${i+1}. `))
    ||!topics[0].includes('Araitz, Atetz, Basaburua e Imotz')
    ||!topics[11].includes('aritmética y geometría'))
    throw new Error('Araitz eta beste hiru udalen 12 gaiak ezin dira egiaztatu');

  const call=baseCall('araitz-joint-services-2026',ARAITZ_JOINT_PAGE,now,'Navarra');
  call.id=stableId('araitz-joint-services-2026','shared-services-replacement-list');
  call.title='Zerbitzu anitzetako langileen ordezkapen-zerrenda · Araitz, Atetz, Basaburua eta Imotz';
  call.organization='Ayuntamientos de Araitz, Atetz, Basaburua e Imotz';
  call.location='Araitz, Atetz, Basaburua e Imotz';call.province='Navarra';
  call.category='Servicios';call.group='C o D según el ayuntamiento';call.places=null;
  call.educationText='Titulación mínima de acceso al nivel C o D, según la plantilla orgánica de cada ayuntamiento.';
  call.acceptedQualifications=[];call.language=null;call.languageStatus='unknown';
  call.requirements=[call.educationText,'Euskera según el nivel exigido en la plantilla orgánica de cada ayuntamiento.','Permiso de conducir clase B.'];
  call.deadline=null;call.status='Pendiente de confirmar';
  call.description='Lista conjunta de 2026 para sustituciones por permisos y otras situaciones en cuatro ayuntamientos, incluido Araitz. Las bases dan 20 días naturales desde el día siguiente a su publicación en el BON, cuya fecha no se ha verificado; no se infiere un último día ni que el plazo siga abierto. El nivel de euskera y la jornada dependen de cada ayuntamiento. No se fija un número de plazas.';
  call.topics=topics;call.syllabusUrl=ARAITZ_JOINT_BASES;call.sourceHash=hash(page+basesHash);
  call.documents=[{title:'Bases y anexo III (12 temas) · lista conjunta de servicios múltiples 2026',url:ARAITZ_JOINT_BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  return callSchema.parse(call);
}

export async function scrapeAraitzJointServices2026(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(ARAITZ_JOINT_PAGE);
  const bases=await pdfText(client,ARAITZ_JOINT_BASES);
  return [parseAraitzJointServices2026(page,bases.text,bases.sha256,now)];
}
