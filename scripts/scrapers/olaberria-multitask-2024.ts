import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='olaberria-multitask-2024';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2024/01/22/c2400270.pdf';
export const BOE='https://www.boe.es/boe/dias/2024/01/30/pdfs/BOE-A-2024-1739.pdf';
const BASES_HASH='ed2680d7efd917b6bd4cb5bfc4e3e1a77f58ec32425206fd1efdcd5ddd2669d4';
const BOE_HASH='6e8914aa4c8784b8fc123d5cd7a52d7c76837729e482b0432947dba1ee48496a';

export function parseOlaberriaMultitask2024(basesText:string,basesHash:string,boeText:string,boeHash:string,now:string):Call {
  const bases=clean(basesText),boe=clean(boeText);
  if(basesHash!==BASES_HASH||boeHash!==BOE_HASH
    ||!bases.includes('AYUNTAMIENTO DE OLABERRIA')
    ||!bases.includes('GAO-I-2024-00270')
    ||!bases.includes('una plaza de Oficial de Cometidos Múltiples')
    ||!bases.includes('Carácter: Funcionario.')
    ||!bases.includes('Grupo: C 2.')
    ||!bases.includes('Perfil lingüístico: 2, con fecha de preceptividad 01-01-2022.')
    ||!bases.includes('permiso de conducción B en vigor')
    ||!bases.includes('TEMARIO GENERAL')||!bases.includes('TEMARIO ESPECÍFICO')
    ||!bases.includes('Tema 16. El municipio de Olaberria.')
    ||!boe.includes('BOE-A-2024-1739')
    ||!boe.includes('Ayuntamiento de Olaberria')
    ||!boe.includes('Una plaza de Oficial de Cometidos Múltiples')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Olaberria: revisar las bases BOG 15/2024 y el anuncio BOE-A-2024-1739');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'oficial-cometidos-multiples-2024');
  call.title='Oficial de cometidos múltiples de Olaberria · 2024';
  call.organization='Ayuntamiento de Olaberria';call.location='Olaberria';call.province='Gipuzkoa';
  call.category='Servicios';call.group='C2';call.places=1;
  call.educationText='Graduado en Educación Secundaria Obligatoria, Graduado Escolar o equivalente.';
  call.acceptedQualifications=['eso'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Permiso de conducción B en vigor.','Perfil lingüístico 2 de euskera (B2), preceptivo.'];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;call.topics=[];
  call.description='Plaza funcionarial histórica C2 por concurso-oposición libre. Los anexos I y II de las bases contienen 4 temas generales y 16 específicos; no se transcriben del PDF a dos columnas. El BOE de 30 de enero de 2024 abrió un plazo de veinte días hábiles desde el día siguiente; el plazo está cerrado y no se calcula su último día. Esta ficha no acredita vacantes actuales ni cubre otras convocatorias de Olaberria o la futura selección del puesto compartido de arquitecto/a con Lazkao.';
  call.documents=[
    {title:'BOG 15/2024 · convocatoria, bases y temarios',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2024-1739 · extracto de convocatoria',url:BOE,kind:'guia',checkedAt:now,sha256:boeHash},
  ];
  call.sourceHash=hash(basesHash+boeHash);
  return callSchema.parse(call);
}

export async function scrapeOlaberriaMultitask2024(client:OfficialClient,now:string):Promise<Call[]> {
  const bases=await pdfText(client,BASES);
  const boe=await pdfText(client,BOE);
  return [parseOlaberriaMultitask2024(bases.text,bases.sha256,boe.text,boe.sha256,now)];
}
