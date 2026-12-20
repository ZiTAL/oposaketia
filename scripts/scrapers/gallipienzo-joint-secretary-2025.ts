import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

export const NOTICE='https://www.caseda.es/convocatoria-para-la-provision-temporal-a-traves-de-concurso-oposicion-del-puesto-de-secretaria-intervencion-para-los-ayuntamientos-de-caseda-y-gallipienzo/';
export const BASES='https://www.caseda.es/wp-content/uploads/sites/62/2025/04/Bases-Convocatoria-Secretaria.pdf';
const BASES_HASH='00d3a0900fa437085f0df2b7cb285ddaeb1277748fc920fc98b142c80ac2e024';

export function parseGallipienzoJointSecretary2025(page:string,bases:string,basesHash:string,now:string):Call{
  const $=load(page);
  const links=$('a[href]').toArray().map(node=>{
    try{return new URL($(node).attr('href')!,NOTICE).pathname;}catch{return '';}
  });
  const body=clean(bases);
  if(!clean($('h2.entry-title').first().text()).includes('SECRETARÍA/INTERVENCIÓN PARA LOS AYUNTAMIENTOS DE CÁSEDA Y GALLIPIENZO')
    ||!links.includes(new URL(BASES).pathname)
    ||basesHash!==BASES_HASH
    ||!body.includes('AGRUPACIÓN DE SERVICIOS ADMINISTRATIVOS DE AYUNTAMIENTOS DE CÁSEDA Y GALLIPIENZO')
    ||!body.includes('sistema de concurso-oposición')
    ||!body.includes('correspondiente al nivel A')
    ||!body.includes('Grado en Derecho')
    ||!body.includes('Grado en Ciencias Políticas y de la Administración')
    ||!body.includes('Licenciatura en Sociología')
    ||!body.includes('hasta las 14:00 horas del día 2 de mayo de 2025')
    ||!body.includes('cuestionario de 40 preguntas teórico-prácticas')
    ||!body.includes('Ley Foral 17/2020 de 16 de diciembre'))
    throw new Error('Cáseda-Gallipienzo joint call or official bases changed');

  const call=baseCall('gallipienzo-joint-secretary-2025',NOTICE,now,'Navarra');
  call.id=stableId('gallipienzo-joint-secretary-2025','2025-temporary-secretary-intervention');
  call.title='Secretaría/Intervención · Cáseda y Gallipienzo (temporal)';
  call.organization='Agrupación de Servicios Administrativos de Ayuntamientos de Cáseda y Gallipienzo';
  call.location='Cáseda y Gallipienzo';call.province='Navarra';
  call.category='Administración';call.group='A';call.places=1;
  call.educationText='Grado en Derecho, Grado en Ciencias Políticas y de la Administración, Licenciatura en Sociología o en Ciencias Políticas y Sociología, o titulación equivalente.';
  call.acceptedQualifications=['derecho','ciencias-politicas','sociologia'];
  call.deadline='2025-05-02';call.status='Cerrada';call.languageStatus='known';
  call.requirements=[call.educationText,'Nacionalidad española y los restantes requisitos de la base 2.ª.'];
  call.description='Concurso-oposición histórico para la provisión temporal del puesto compartido de Secretaría/Intervención y una lista de aspirantes. Las bases incluyen un ejercicio tipo test de 40 preguntas y su temario. La lista definitiva de personas admitidas se publicó en mayo de 2025. No es una plaza exclusiva de Gallipienzo ni acredita vacantes actuales o cobertura de otros procesos.';
  call.topics=[];call.syllabusUrl=BASES;
  call.sourceHash=hash(page+basesHash);
  call.documents=[{title:'Bases y temario · agrupación Cáseda-Gallipienzo (2025)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  return callSchema.parse(call);
}

export async function scrapeGallipienzoJointSecretary2025(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(NOTICE);
  const bases=await pdfText(client,BASES);
  return [parseGallipienzoJointSecretary2025(page,bases.text,bases.sha256,now)];
}
