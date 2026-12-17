import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='zumarraga-urbanism-2024';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2024/11/26/c2408442.pdf';
export const BOE='https://www.boe.es/boe/dias/2024/12/04/pdfs/BOE-A-2024-25280.pdf';
const BASES_HASH='0ed7919d1a04928013b23112f9acbab3aaaadfdf8b4bd0ff0c62f9e0830c462c';
const BOE_HASH='fa19540e09c4a23f908c4d6e392bd8e683a47d0e566cb314a2dfae041c3e7cb0';

export function parseZumarragaUrbanism2024(basesText:string,basesHash:string,boeText:string,boeHash:string,now:string):Call[]{
  const bases=clean(basesText),boe=clean(boeText);
  if(basesHash!==BASES_HASH||boeHash!==BOE_HASH
    ||!bases.includes('AYUNTAMIENTO DE ZUMARRAGA')
    ||!bases.includes('GAO-I-2024-08442')
    ||!bases.includes('DECRETO 1101/2024')
    ||!bases.includes('1 PLAZA DE TÉCNICO/A DE ADMINISTRACIÓN GENERAL')
    ||!bases.includes('1 PLAZA DE ARQUITECTO/A')
    ||!boe.includes('Ayuntamiento de Zumarraga')
    ||!boe.includes('Una plaza de Técnico/a de Administración General')
    ||!boe.includes('Una plaza de Arquitecto/a')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Zumarraga: revisar BOG 228/2024 y BOE-A-2024-25280');

  return ([
    ['tecnico-administracion-general-urbanismo','Técnico/a de Administración General · Urbanismo','Administración'],
    ['arquitecto','Arquitecto/a · Urbanismo','Servicios'],
  ] as const).map(([identity,title,category])=>{
    const call=baseCall(SOURCE,BASES,now,'Euskadi');
    call.id=stableId(SOURCE,identity);
    call.title=title;call.organization='Ayuntamiento de Zumarraga';call.location='Zumarraga';call.province='Gipuzkoa';
    call.category=category;call.group='A1';call.places=1;
    call.educationText='Consulte la titulación exigida en las bases específicas oficiales.';
    call.requirements=['Consulte las bases específicas oficiales para los requisitos de acceso y el perfil lingüístico.'];
    call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;call.topics=[];
    call.description='Plaza histórica de la oferta ordinaria de 2022, convocada por concurso-oposición en turno libre. El BOE de 4 de diciembre de 2024 abrió veinte días hábiles desde el día siguiente; el plazo está cerrado y no se calcula su último día. Las bases modificadas contienen el temario, que no se transcribe del PDF a dos columnas. Esta ficha no acredita vacantes actuales ni cubre otras convocatorias de Zumarraga.';
    call.documents=[
      {title:'BOG 228/2024 · bases modificadas y temarios',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
      {title:'BOE-A-2024-25280 · extracto de convocatoria',url:BOE,kind:'guia',checkedAt:now,sha256:boeHash},
    ];
    call.sourceHash=hash(identity+basesHash+boeHash);
    return callSchema.parse(call);
  });
}

export async function scrapeZumarragaUrbanism2024(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  const boe=await pdfText(client,BOE);
  return parseZumarragaUrbanism2024(bases.text,bases.sha256,boe.text,boe.sha256,now);
}
