import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,pdfText,stableId} from './shared';

const SOURCE='iruna-oca-tag-pool-2025';
export const NOTICE='https://www.araba.eus/BOTHA/Boletines/2025/118/2025_118_02972_C.pdf';
export const BASES='https://www.irunadeoca.com/wp-content/uploads/BASES_CONVOCATORIA_BOLSA_TECNICO-PUBLICACION_93755_12784_6.pdf';
const NOTICE_HASH='4508fbcec4edb313fd7efbc2a75e16f0c928c0418b8c59b0b57be12d84e17293';
const BASES_HASH='16be9222d473672b36fbc9705f1bc1f6ccb55719815e51934e4f53c414a9183f';
const EDUCATION='Licenciado o grado en Derecho, Ciencias Políticas y de la Administración, Administración y Dirección de Empresas, Economía, Ciencias Actuariales y Financieras, Grado en Relaciones Laborales y Recursos Humanos o equivalente o diploma universitario de Derecho, titulación de grado de Administración y Dirección de Empresas o Economía o equivalente, diplomatura universitaria en Ciencias Económicas o Empresariales o equivalente.';

export function parseIrunaOcaTagPool2025(noticeText:string,noticeHash:string,basesText:string,basesHash:string,now:string):Call {
  const notice=clean(noticeText),bases=clean(basesText);
  if(noticeHash!==NOTICE_HASH||basesHash!==BASES_HASH
    ||!notice.includes('AYUNTAMIENTO DE IRUÑA DE OCA')
    ||!notice.includes('2025-02972')
    ||!notice.includes('diez días hábiles')
    ||!bases.includes('resolución de Alcaldía nº 724/25')
    ||!bases.includes('BOLSA DE EMPLEO, CON CARÁCTER TEMPORAL')
    ||!bases.includes('Grupo: A1')
    ||!bases.includes('P.L 3- C1-Preceptividad 14 de julio de 2025')
    ||!bases.includes('Ciencias Actuariales y Financieras')
    ||!bases.includes('Grado en Relaciones Laborales y Recursos Humanos')
    ||!bases.includes('El sistema de selección será mediante concurso.'))
    throw new Error('Iruña de Oca: revisar la convocatoria o las bases de la bolsa TAG 2025');

  const call=baseCall(SOURCE,NOTICE,now,'Euskadi');
  call.id=stableId(SOURCE,'2025-02972-tag-pool');
  call.title='Bolsa temporal de técnico/a de administración general · 2025';
  call.organization='Ayuntamiento de Iruña de Oca';
  call.location='Iruña de Oca';call.province='Araba / Álava';
  call.category='Administración';call.group='A1';call.places=1;
  call.educationText=EDUCATION;call.acceptedQualifications=educationIds(EDUCATION);
  call.requirements=[EDUCATION,'Euskera: perfil lingüístico 3 (C1), preceptivo desde el 14/07/2025.'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Bolsa temporal para cubrir las necesidades de una plaza de técnico/a de administración general, por concurso de méritos. El BOTHA 118/2025, publicado el 17/10/2025, abrió diez días hábiles desde el día siguiente; no se calcula el último día absoluto. La inscripción histórica está cerrada; la vigencia actual de la bolsa no está verificada. Las bases no incluyen temario de examen. Esta fuente no cubre otras convocatorias municipales ni vacantes actuales.';
  call.documents=[
    {title:'BOTHA 118/2025 · anuncio 2025-02972',url:NOTICE,kind:'bases',checkedAt:now,sha256:noticeHash},
    {title:'Ayuntamiento de Iruña de Oca · resolución 724/25 y bases completas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
  ];
  call.sourceHash=hash(noticeHash+basesHash);
  return callSchema.parse(call);
}

export async function scrapeIrunaOcaTagPool2025(client:OfficialClient,now:string):Promise<Call[]> {
  const notice=await pdfText(client,NOTICE);
  const bases=await pdfText(client,BASES);
  return [parseIrunaOcaTagPool2025(notice.text,notice.sha256,bases.text,bases.sha256,now)];
}
