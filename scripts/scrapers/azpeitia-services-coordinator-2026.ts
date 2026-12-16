import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='azpeitia-services-coordinator-2026';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2026/09/21/c2606027.pdf';
export const BOE='https://www.boe.es/boe/dias/2026/10/02/pdfs/BOE-A-2026-20496.pdf';
const BASES_HASH='eb92044940992b9b8ac56a61d7dbe05c31df869097c20148298b6c07a321d605';
const BOE_HASH='b1388b2e29c91efe5a86cb30b6fa6f00a4179e302ab60e400264ce4841ac75f3';

export function parseAzpeitiaServicesCoordinator2026(basesText:string,basesHash:string,boeText:string,boeHash:string,now:string):Call {
  const bases=clean(basesText),boe=clean(boeText);
  if(basesHash!==BASES_HASH || boeHash!==BOE_HASH
    ||!bases.includes('AYUNTAMIENTO DE AZPEITIA')
    ||!bases.includes('2026HPLO0003')
    ||!bases.includes('una plaza de Coordinador/a de Servicios')
    ||!bases.includes('Subgrupo de clasificación profesional: C1')
    ||!bases.includes('título de Bachiller, del título de')
    ||!bases.includes('permisos de conducción de las clases B y C')
    ||!bases.includes('perfil lingüístico C1C1')
    ||!bases.includes('TEMARIO GENERAL')
    ||!bases.includes('TEMARIO ESPECÍFICO DE COORDINADOR/A DE SERVICIOS')
    ||!bases.includes('Tema 40.')
    ||!boe.includes('BOE-A-2026-20496')
    ||!boe.includes('Una plaza de Coordinador/a de Servicios')
    ||!boe.includes('veinte días naturales'))
    throw new Error('Azpeitia: revisar las bases y el extracto de 2026HPLO0003');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'2026HPLO0003');
  call.title='Coordinador/a de Servicios · concurso-oposición libre 2026';
  call.organization='Ayuntamiento de Azpeitia';call.location='Azpeitia';call.province='Gipuzkoa';
  call.category='Servicios';call.group='C1';call.places=1;
  call.educationText='Título de Bachiller, Técnico o titulación declarada legalmente equivalente.';
  call.acceptedQualifications=['bachiller','fp-medio'];
  call.requirements=[call.educationText,'Permisos de conducción B y C en vigor.','Perfil lingüístico C1C1 de euskera (nivel C1), preceptivo; puede acreditarse mediante la prueba del proceso.'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;
  call.description='Una plaza funcionarial C1 de coordinador/a de servicios por concurso-oposición libre. Los anexos I y II de las bases publican 40 temas; consulta el PDF para el texto íntegro. El BOE de 2 de octubre de 2026 abrió veinte días naturales de solicitudes desde el día siguiente; la inscripción histórica está cerrada y no se calcula un último día absoluto. Esta ficha cubre solo el expediente 2026HPLO0003, no los otros procesos de Azpeitia ni vacantes actuales.';
  call.documents=[
    {title:'BOG 179/2026 · convocatoria, bases y temario de 2026HPLO0003',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2026-20496 · extracto y plazo de solicitudes',url:BOE,kind:'guia',checkedAt:now,sha256:boeHash},
  ];
  call.sourceHash=hash(basesHash+boeHash);
  return callSchema.parse(call);
}

export async function scrapeAzpeitiaServicesCoordinator2026(client:OfficialClient,now:string):Promise<Call[]> {
  const bases=await pdfText(client,BASES);
  const boe=await pdfText(client,BOE);
  return [parseAzpeitiaServicesCoordinator2026(bases.text,bases.sha256,boe.text,boe.sha256,now)];
}
