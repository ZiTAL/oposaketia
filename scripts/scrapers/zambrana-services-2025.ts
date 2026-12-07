import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,htmlText,pdfText,stableId} from './shared';

const SOURCE='zambrana-services-2025';
export const BASES='https://www.araba.eus/BOTHA/Boletines/2025/083/2025_083_02120_C.pdf';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2025-17967';
const BASES_HASH='3fdeb43acf09e4a59b49ff6ad56c62b5d06d7b83d5b8c633bd62a67f701016dc';

export function parseZambranaServices2025(basesText:string,basesHash:string,boeHtml:string,now:string):Call {
  const bases=clean(basesText);
  const boe=htmlText(boeHtml);
  if(basesHash!==BASES_HASH
    ||!bases.includes('2025-02120')
    ||!bases.includes('AYUNTAMIENTO DE ZAMBRANA')
    ||!bases.includes('una plaza de personal laboral fijo de oficial/a de servicios múltiples')
    ||!bases.includes('subgrupo C2. Graduado en Educación Secundaria Obligatoria o equivalente')
    ||!bases.includes('Perfil Lingüístico: PL1 (B1) Sin fecha de preceptividad')
    ||!bases.includes('Requisitos específicos: Permiso de conducir “B”')
    ||!bases.includes('se conformará una bolsa de empleo')
    ||!bases.includes('Tema 23. Conceptos generales de ortografía')
    ||!boe.includes('BOE-A-2025-17967')
    ||!boe.includes('Una plaza de Oficial de Servicios Múltiples')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Zambrana: revisar las bases o el extracto del BOE');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'oficial-servicios-multiples-2025-02120');
  call.title='Oficial/a de servicios múltiples · concurso-oposición 2025';
  call.organization='Ayuntamiento de Zambrana';
  call.location='Zambrana';call.province='Araba / Álava';
  call.category='Servicios';call.group='C2';call.places=1;
  call.educationText='Graduado en Educación Secundaria Obligatoria o equivalente.';
  call.acceptedQualifications=['eso'];
  call.requirements=[call.educationText,'Permiso de conducir clase B.'];
  call.language=null;call.languageStatus='known';
  call.deadline='2025-10-08';call.status='Cerrada';
  call.syllabusUrl=BASES;
  call.description='Una plaza de personal laboral fijo por concurso-oposición libre. El PL1 (B1) no tiene fecha de preceptividad; el euskera se valora como mérito y no se presenta como requisito. Las bases incluyen 23 temas y prevén una bolsa de contratación temporal tras cubrir la plaza. El BOE publicó el extracto el 10/09/2025; el ayuntamiento fijó el plazo del 11/09 al 08/10/2025. Esta fuente cubre sólo esta convocatoria histórica, no el estado de la bolsa, otros procesos municipales ni vacantes actuales.';
  call.documents=[
    {title:'BOTHA 83/2025, anuncio 2025-02120 · bases y 23 temas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2025-17967 · extracto y plazo',url:BOE,kind:'bases',checkedAt:now,sha256:hash(boeHtml)},
  ];
  call.sourceHash=hash(basesHash+boeHtml);
  return callSchema.parse(call);
}

export async function scrapeZambranaServices2025(client:OfficialClient,now:string):Promise<Call[]> {
  const bases=await pdfText(client,BASES);
  const boe=await client.text(BOE);
  return [parseZambranaServices2025(bases.text,bases.sha256,boe,now)];
}
