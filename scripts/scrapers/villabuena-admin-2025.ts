import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,htmlText,pdfText,stableId} from './shared';

const SOURCE='villabuena-admin-2025';
export const BASES='https://www.araba.eus/botha/Boletines/2025/101/2025_101_02564_C.pdf';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2025-18403';
export const ADMITTED='https://www.araba.eus/botha/Boletines/2026/011/2026_011_00149_C.pdf';
const BASES_HASH='921d9f4f3e79c7504ff1f607b05a1257f17eb36b43353f2e387b14f36b394d28';

export function parseVillabuenaAdmin2025(basesText:string,basesHash:string,boeHtml:string,admittedText:string,admittedHash:string,now:string):Call {
  const bases=clean(basesText);
  const boe=htmlText(boeHtml);
  const admitted=clean(admittedText);
  if(basesHash!==BASES_HASH
    ||!bases.includes('2025-02564')
    ||!bases.includes('AYUNTAMIENTO DE VILLABUENA DE ÁLAVA')
    ||!bases.includes('una (1) plaza de auxiliar administrativo/a')
    ||!bases.includes('Grupo: C2')
    ||!bases.includes('Titulación: educación secundaria obligatoria')
    ||!bases.includes('Perfil lingüístico: 2, sin fecha de preceptividad')
    ||!bases.includes('d) Estar en posesión del permiso de conducir tipo B')
    ||!bases.includes('TEMA 30 Procesador de textos')
    ||!boe.includes('BOE-A-2025-18403')
    ||!boe.includes('Una plaza de Auxiliar administrativo/a')
    ||!boe.includes('veinte días hábiles')
    ||!admitted.includes('AYUNTAMIENTO DE VILLABUENA DE ÁLAVA')
    ||!admitted.includes('relaciones definitivas de personas admitidas y excluidas')
    ||!admitted.includes('2026-00149'))
    throw new Error('Villabuena de Álava: revisar las bases, la convocatoria o la lista definitiva');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'auxiliar-administrativo-2025-02564');
  call.title='Auxiliar administrativo/a · concurso-oposición libre 2025';
  call.organization='Ayuntamiento de Villabuena de Álava';
  call.location='Villabuena de Álava';call.province='Araba / Álava';
  call.category='Administración';call.group='C2';call.places=1;
  call.educationText='Educación Secundaria Obligatoria o titulación equivalente.';
  call.acceptedQualifications=['eso'];
  call.requirements=[call.educationText,'Permiso de conducir tipo B.'];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.syllabusUrl=BASES;
  call.description='Una plaza funcionarial C2 por concurso-oposición libre. El perfil lingüístico 2 no tiene fecha de preceptividad, por lo que no se presenta como requisito obligatorio. El BOTHA 101/2025 publica las bases y los 30 temas; el BOE abrió un plazo de veinte días hábiles desde el día siguiente al 17 de septiembre de 2025. El BOTHA 11/2026 publica la lista definitiva de personas admitidas y excluidas, por lo que la inscripción está cerrada. No se calcula una fecha absoluta de cierre. Esta ficha cubre sólo este proceso histórico, no otros procesos municipales ni vacantes actuales.';
  call.documents=[
    {title:'BOTHA 101/2025, anuncio 2025-02564 · bases y 30 temas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2025-18403 · convocatoria y plazo',url:BOE,kind:'bases',checkedAt:now,sha256:hash(boeHtml)},
    {title:'BOTHA 11/2026, anuncio 2026-00149 · lista definitiva',url:ADMITTED,kind:'guia',checkedAt:now,sha256:admittedHash},
  ];
  call.sourceHash=hash(basesHash+boeHtml+admittedHash);
  return callSchema.parse(call);
}

export async function scrapeVillabuenaAdmin2025(client:OfficialClient,now:string):Promise<Call[]> {
  const bases=await pdfText(client,BASES);
  const boe=await client.text(BOE);
  const admitted=await pdfText(client,ADMITTED);
  return [parseVillabuenaAdmin2025(bases.text,bases.sha256,boe,admitted.text,admitted.sha256,now)];
}
