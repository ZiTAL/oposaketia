import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='laukiz-cleaner-2022';
export const LAUKIZ_PAGE='https://www.euskadi.eus/web01-sedeopec/es/contenidos/empleo_publico/laukiz_garbitzaile/es_def/index.shtml';
export const LAUKIZ_GENERAL='https://www.euskadi.eus/contenidos/empleo_publico/laukiz_garbitzaile/es_def/adjuntos/BASES_GENER_Laukiz.pdf';
export const LAUKIZ_SPECIFIC='https://www.euskadi.eus/contenidos/empleo_publico/laukiz_garbitzaile/es_def/adjuntos/Bases_espec_limp_Laukiz.pdf';
const GENERAL_SHA256='5a9297cc1600180f7b25c6b261cf5338522c360bbf8a88c9ccbd9fccd2dfd3ee';
const SPECIFIC_SHA256='a6d4b9af863a60e4897b67e6f33dd38ada82fdbbbda092618195d7c9088e3679';

export function parseLaukizCleaner2022(pageHtml:string,generalText:string,generalHash:string,specificText:string,specificHash:string,now:string):Call{
  const $=load(pageHtml);
  const page=clean($('body').text());
  const links=new Set($('a[href]').toArray().map(element=>new URL($(element).attr('href')!,LAUKIZ_PAGE).href));
  const general=clean(generalText),specific=clean(specificText);
  if(!page.includes('Ayuntamiento de Laukiz')||!page.includes('Limpiador/a')
    ||!page.includes('21/04/2023 - 19/05/2023')
    ||!links.has(LAUKIZ_GENERAL)||!links.has(LAUKIZ_SPECIFIC)
    ||generalHash!==GENERAL_SHA256||specificHash!==SPECIFIC_SHA256
    ||!general.includes('BOB-2022a239-(II-5543)')
    ||!general.includes('Ayuntamiento de Laukiz')
    ||!specific.includes('BOB-2022a239-(II-5852)')
    ||!specific.includes('Se convocan 1 plaza de limpiador/a')
    ||!specific.includes('Certificado escolaridad o equivalente')
    ||!specific.includes('PL1 de carácter no preceptivo')
    ||!specific.includes('El sistema de selección será el de concurso'))
    throw new Error('Laukizko 2022ko garbitzailearen deialdia berrikusi behar da');

  const call=baseCall(SOURCE,LAUKIZ_PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'limpiador-estabilizacion-2022');
  call.title='Limpiador/a · estabilización 2022';
  call.organization='Ayuntamiento de Laukiz';call.location='Laukiz';call.province='Bizkaia';
  call.category='Servicios';call.group='AP';call.places=1;
  call.educationText='Certificado de escolaridad o equivalente.';
  call.acceptedQualifications=[];
  call.language=null;call.languageStatus='known';
  call.requirements=[call.educationText];
  call.deadline='2023-05-19';call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Una plaza de limpiador/a E (AP), jornada parcial del 80%, por turno libre y concurso excepcional de estabilización. El PL1 no es preceptivo y se valora como mérito. La ficha oficial de Euskadi indica solicitudes del 21/04/2023 al 19/05/2023. Las bases generales y específicas están publicadas en el BOB 239/2022; no hay temario de examen. Proceso histórico cerrado; esta fuente no acredita vacantes actuales ni cubre otras convocatorias de Laukiz.';
  call.documents=[
    {title:'BOB 239/2022 · bases generales de estabilización (II-5543)',url:LAUKIZ_GENERAL,kind:'bases',checkedAt:now,sha256:generalHash},
    {title:'BOB 239/2022 · bases específicas de limpiador/a (II-5852)',url:LAUKIZ_SPECIFIC,kind:'bases',checkedAt:now,sha256:specificHash},
  ];
  call.sourceHash=hash(generalHash+specificHash);
  return callSchema.parse(call);
}

export async function scrapeLaukizCleaner2022(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(LAUKIZ_PAGE);
  const general=await pdfText(client,LAUKIZ_GENERAL);
  const specific=await pdfText(client,LAUKIZ_SPECIFIC);
  return [parseLaukizCleaner2022(page,general.text,general.sha256,specific.text,specific.sha256,now)];
}
