import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='torralba-secretary-2024';
export const BASES='https://ayuntamientodeazuelo.com/wp-content/uploads/2024/10/CONDICIONADO-FINAL-AGRUPACION-DE-AYUNTAMIENTOS-DE-TORRALBA-DEL-RIO-AZUELO-Y-ESPRONCEDA.pdf';
const BASES_HASH='355121d73cc051c9e148d0a586c6eb83b11b1b75e1e8dacc381b0adeeaf5ee5b';

export function parseTorralbaSecretary2024(text:string,sha256:string,now:string):Call{
  const normalized=clean(text);
  const programme=text.match(/siguiente temario:\s*([\s\S]*?)El tiempo de duración/i)?.[1]??'';
  const topics:string[]=[];
  for(const line of programme.split(/\r?\n/)){
    const value=clean(line);
    if(value.startsWith('•'))topics.push(value.slice(1).trim());
    else if(value&&topics.length)topics[topics.length-1]+=' '+value;
  }
  if(sha256!==BASES_HASH
    ||!normalized.includes('AGRUPACIÓN DE AYUNTAMIENTOS DE TORRALBA DEL RÍO, AZUELO Y ESPRONCEDA')
    ||!normalized.includes('provisión temporal mediante el sistema de concurso-oposición de la plaza de Secretaría/Intervención')
    ||!normalized.includes('hasta las 14:00 horas del día 16 de octubre de 2024')
    ||!normalized.includes('En, Torralba del Río a 4 de octubre de 2024')
    ||topics.length!==13
    ||!topics[0].startsWith('La Constitución Española de 1978')
    ||!topics[12].startsWith('Ley Foral 17/2020'))
    throw new Error('Torralba, Azuelo eta Esproncedako 2024ko oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Navarra');
  call.id=stableId(SOURCE,'secretaria-intervencion-2024');
  call.title='Secretaría/Intervención · contratación temporal';
  call.organization='Agrupación de Ayuntamientos de Torralba del Río, Azuelo y Espronceda';
  call.location='Torralba del Río, Azuelo y Espronceda';call.province='Navarra';
  call.category='Administración';call.group='A';call.places=1;
  call.educationText='Grado en Derecho; Grado en Ciencias Políticas y de la Administración; Licenciatura en Sociología; Licenciatura en Ciencias Políticas y Sociología; títulos equivalentes según las bases.';
  call.acceptedQualifications=['derecho','ciencias-politicas','sociologia'];
  call.requirements=[call.educationText,'Estar inscrito/a como demandante de empleo o mejora de empleo, según la base 3.'];
  call.deadline='2024-10-16';call.status='Cerrada';
  call.description='Concurso-oposición temporal y lista de aspirantes de la agrupación de tres ayuntamientos. Las solicitudes se dirigían al Ayuntamiento de Torralba del Río hasta las 14:00 del 16 de octubre de 2024. Convocatoria histórica; la web de Azuelo conserva las bases firmadas. Este registro no representa una plaza exclusiva de Torralba ni la cobertura completa de sus procesos.';
  call.topics=topics;call.syllabusUrl=BASES;call.sourceHash=hash(text);
  call.documents=[{title:'Bases firmadas y temario · agrupación de Torralba del Río, Azuelo y Espronceda (2024)',url:BASES,kind:'bases',checkedAt:now,sha256}];
  return callSchema.parse(call);
}

export async function scrapeTorralbaSecretary2024(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseTorralbaSecretary2024(bases.text,bases.sha256,now)];
}
