import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='legorreta-monitors-2026';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2026/04/08/c2601730.pdf';
const BASES_HASH='9c369c856027a56a464cee7718cc248439011c4f05cc707305f454a0c6aa68d6';

export function parseLegorretaMonitors2026(text:string,sha256:string,now:string):Call{
  const bases=clean(text);
  if(sha256!==BASES_HASH
    ||!bases.includes('AYUNTAMIENTO DE LEGORRETA')
    ||!bases.includes('EK\\CV GAO-I-2026-01730')
    ||!bases.includes('Bases reguladoras para la contratación de monito-')
    ||!bases.includes('contratación laboral-temporal a través del sistema de concurso-')
    ||!bases.includes('El plazo de presentación de las instancias será del 13 al 20')
    ||!bases.includes('Bachille-')
    ||!bases.includes('nivel B-2')
    ||!bases.includes('número de plazas'))
    throw new Error('Legorretako 2026ko udalekuetako begiraleen oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'gao-2026-01730');
  call.title='Monitores/as de colonias abiertas · verano 2026';
  call.organization='Ayuntamiento de Legorreta';
  call.location='Legorreta';call.province='Gipuzkoa';
  call.category='Educación';call.places=null;
  call.educationText='Bachillerato, Formación Profesional de Segundo Grado o título equivalente o superior.';
  call.acceptedQualifications=[];
  call.requirements=[call.educationText,'Euskera B2 acreditado o prueba oral y escrita en el proceso.','Título de monitor/a de tiempo libre, animación sociocultural o dinamización de actividades educativas infantiles y juveniles; las bases permiten continuar con aspirantes sin ese título si las solicitudes tituladas son menos que las plazas.'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.deadline='2026-04-20';call.status='Cerrada';
  call.description='Contratación laboral temporal mediante concurso-oposición para los programas de colonias infantiles y juveniles de 2026. El número de contrataciones depende de la participación, sin cifra fija publicada. Solicitudes del 13 al 20 de abril de 2026. La prueba incluye cultura general del municipio y cuestiones sobre tiempo libre y juventud; las bases no publican un temario enumerado. Esta ficha cubre solo GAO-I-2026-01730, no otros procesos municipales ni vacantes actuales.';
  call.documents=[{title:'BOG 63/2026, GAO-I-2026-01730 · convocatoria y bases',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(sha256);
  return callSchema.parse(call);
}

export async function scrapeLegorretaMonitors2026(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseLegorretaMonitors2026(bases.text,bases.sha256,now)];
}
