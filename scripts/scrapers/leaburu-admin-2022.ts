import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='leaburu-admin-2022';
export const PAGE='https://www.leaburutxarama.eus/eu/lan-eskaintzak';
export const BASES='https://www.leaburutxarama.eus/documents/135204/31724326/Oinarriak.pdf/d0afd7d1-7c05-f754-c49b-cc2a456078bc?t=1685701245000';
export const CORRECTION='https://www.leaburutxarama.eus/documents/135204/31724326/Errore_zuzenketa.pdf/3c3b353a-dbf7-5db0-657d-380f2c24f9cc?t=1685701244000';
export const BOE='https://www.leaburutxarama.eus/documents/135204/31724326/BOE.pdf/d8d4f076-ac7a-fb76-d23f-4c196e214d9b?t=1685701246000';
const BASES_HASH='5abdd254dfa04c9989932e2d7c20c65d9ed1e7e1cac4b7dd0f2b4bedea4cbaec';
const CORRECTION_HASH='978f325c758a2aef64d5a70a6e8e309c23b79df4979f8d2f1f12cb6cc6a2f069';
const BOE_HASH='f6ce187d5a4d1ee4bea1cc055955b0623717c532e22201f0d9b6ced8a29d4628';

export function parseLeaburuAdmin2022(basesText:string,basesHash:string,correctionText:string,correctionHash:string,boeText:string,boeHash:string,now:string):Call{
  const bases=clean(basesText),correction=clean(correctionText),boe=clean(boeText);
  if(basesHash!==BASES_HASH||correctionHash!==CORRECTION_HASH||boeHash!==BOE_HASH
    ||!bases.includes('AYUNTAMIENTO DE LEABURU')
    ||!bases.includes('Número de plazas: 1.')
    ||!bases.includes('Grupo: C1.')
    ||!bases.includes('Perfil lingüístico: 3.')
    ||!bases.includes('Titulación: Bachiller o el título de Técnico o equivalente.')
    ||!bases.includes('Sistema de selección: Concurso.')
    ||!correction.includes('Corrección de errores')
    ||!correction.includes('encomienda de gestión a la Diputación Foral de Gipuzkoa')
    ||!boe.includes('BOE-A-2023-12703')
    ||!boe.includes('Una plaza de Administrativo')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Leaburu: revisar las bases, corrección o convocatoria BOE');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'administrativo-2022-op01');
  call.title='Administrativo/a · estabilización 2022';
  call.organization='Ayuntamiento de Leaburu';
  call.location='Leaburu';call.province='Gipuzkoa';
  call.category='Administración';call.group='C1';call.places=1;
  call.educationText='Bachiller, título de Técnico o equivalente.';
  call.acceptedQualifications=['bachiller','fp-medio'];
  call.requirements=[call.educationText,'Euskera, perfil lingüístico 3 preceptivo.'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Plaza funcionarial de turno libre por concurso de méritos en la estabilización excepcional de 2022. El BOE de 30/05/2023 abrió veinte días hábiles desde el día siguiente; no se calcula el último día absoluto. La corrección de febrero de 2023 aclara la encomienda de gestión a la Diputación Foral de Gipuzkoa. El municipio publicó resultados definitivos en diciembre de 2024. No hay temario de examen. Esta fuente cubre sólo esta plaza histórica, no otros procesos municipales ni vacantes actuales.';
  call.documents=[
    {title:'BOG 241/2022 · convocatoria y bases',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOG 27/2023 · corrección de las bases',url:CORRECTION,kind:'bases',checkedAt:now,sha256:correctionHash},
    {title:'BOE-A-2023-12703 · extracto y plazo',url:BOE,kind:'bases',checkedAt:now,sha256:boeHash},
  ];
  call.sourceHash=hash(basesHash+correctionHash+boeHash);
  return callSchema.parse(call);
}

export async function scrapeLeaburuAdmin2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  const correction=await pdfText(client,CORRECTION);
  const boe=await pdfText(client,BOE);
  return [parseLeaburuAdmin2022(bases.text,bases.sha256,correction.text,correction.sha256,boe.text,boe.sha256,now)];
}
