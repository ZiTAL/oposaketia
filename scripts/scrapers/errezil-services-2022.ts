import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='errezil-services-2022';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2022/12/30/c2208344.pdf';
export const BOE='https://www.boe.es/boe/dias/2023/05/29/pdfs/BOE-A-2023-12557.pdf';
const BASES_HASH='b9b85122f2c39b6ab8c4c727729166f6530ed84d9d4cd94861181d98046c996d';
const BOE_HASH='f68cfd5c02cfd5cf9c2a376122a3c9b05e9a2df4c50fd742796433f58b7401f4';

export function parseErrezilServices2022(basesText:string,basesHash:string,boeText:string,boeHash:string,now:string):Call{
  const bases=clean(basesText),boe=clean(boeText);
  if(basesHash!==BASES_HASH||boeHash!==BOE_HASH
    ||!bases.includes('AYUNTAMIENTO DE ERREZIL')
    ||!bases.includes('Se convoca 1 plaza de la categoría laboral operario de')
    ||!bases.includes('Escolaridad o equivalente.')
    ||!bases.includes('perfil lingüístico 2')
    ||!bases.includes('Permiso de conducir B1')
    ||!bases.includes('El sistema de selección será el de concurso')
    ||!boe.includes('BOE-A-2023-12557')
    ||!boe.includes('Una plaza de Operario de Servicios')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Errezil: revisar las bases BOG o la convocatoria BOE');

  const call=baseCall(SOURCE,BOE,now,'Euskadi');
  call.id=stableId(SOURCE,'c2208344-BOE-A-2023-12557');
  call.title='Operario/a de servicios · estabilización 2022';
  call.organization='Ayuntamiento de Errezil';
  call.location='Errezil';call.province='Gipuzkoa';
  call.category='Servicios';call.group='E';call.places=1;
  call.educationText='Certificado de Escolaridad o equivalente.';
  call.requirements=[call.educationText,'Permiso de conducir B1.','Euskera, perfil lingüístico 2 preceptivo para el puesto convocado.'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Plaza laboral de turno libre por concurso de méritos en la estabilización excepcional de 2022. El BOE del 29/05/2023 abrió veinte días hábiles desde el día siguiente; la inscripción histórica está cerrada y no se calcula un último día absoluto. Las bases incluyen una prueba de euskera cuando procede, pero no un temario de oposición. La página municipal de empleo no publica contenido visible; esta ficha cubre solo la convocatoria documentada en BOG 247/2022 y BOE-A-2023-12557, no otras convocatorias ni vacantes actuales.';
  call.documents=[
    {title:'BOG 247/2022 · bases generales y específicas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2023-12557 · extracto y plazo',url:BOE,kind:'bases',checkedAt:now,sha256:boeHash},
  ];
  call.sourceHash=hash(basesHash+boeHash);
  return callSchema.parse(call);
}

export async function scrapeErrezilServices2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  const boe=await pdfText(client,BOE);
  return [parseErrezilServices2022(bases.text,bases.sha256,boe.text,boe.sha256,now)];
}
