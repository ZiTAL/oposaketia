import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,htmlText,pdfText,stableId} from './shared';

const SOURCE='legutio-culture-2025';
export const BASES='https://www.araba.eus/botha/Boletines/2025/093/2025_093_02361_C.pdf';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2025-24884';
const BASES_HASH='7960097e7cb5fabd94d990bd964d885426f8008c3625d5e14339813ee0c691c5';

export function parseLegutioCulture2025(basesText:string,basesHash:string,boeHtml:string,now:string):Call {
  const bases=clean(basesText),boe=htmlText(boeHtml);
  if(basesHash!==BASES_HASH
    ||!bases.includes('2025-02361')
    ||!bases.includes('AYUNTAMIENTO DE LEGUTIO')
    ||!bases.includes('número de vacantes: una')
    ||!bases.includes('subgrupo : A1')
    ||!bases.includes('título: grado, perfil lingüístico: 4 (TP)')
    ||!bases.includes('Estar en posesión de titulación de grado universitario')
    ||!bases.includes('Estar en posesión del perfil lingüístico 4 de euskera')
    ||!bases.includes('TEMARIO GENERAL')
    ||!bases.includes('Tema 92. El Museo de Alfarería de Ollerías/Ollerieta')
    ||!boe.includes('BOE-A-2025-24884')
    ||!boe.includes('Una plaza de Técnico de euskera y cultura')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Legutio: revisar las bases o el anuncio del BOE');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'2025-02361');
  call.title='Técnico/a de euskera y cultura · concurso-oposición libre 2025';
  call.organization='Ayuntamiento de Legutio';call.location='Legutio';call.province='Araba / Álava';
  call.category='Administración';call.group='A1';call.places=1;
  call.educationText='Grado universitario o equivalente conforme a la normativa aplicable.';
  call.acceptedQualifications=['grado'];
  call.requirements=[call.educationText,'Perfil lingüístico 4 de euskera.'];
  call.language={name:'euskera',level:'C2'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;
  call.description='Una plaza funcionarial A1 por concurso-oposición libre. El BOTHA 93/2025 publica las bases y los 92 temas. El BOE de 6 de diciembre de 2025 abrió un plazo de veinte días hábiles; el ayuntamiento lo amplió hasta el 29 de enero de 2026 y publicó una lista provisional de personas admitidas en octubre de 2026. La inscripción está cerrada. Esta ficha cubre sólo este proceso histórico, no otros procesos municipales ni vacantes actuales.';
  call.documents=[
    {title:'BOTHA 93/2025, anuncio 2025-02361 · bases y 92 temas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2025-24884 · convocatoria',url:BOE,kind:'bases',checkedAt:now,sha256:hash(boeHtml)},
  ];
  call.sourceHash=hash(basesHash+boeHtml);
  return callSchema.parse(call);
}

export async function scrapeLegutioCulture2025(client:OfficialClient,now:string):Promise<Call[]> {
  const bases=await pdfText(client,BASES);
  const boe=await client.text(BOE);
  return [parseLegutioCulture2025(bases.text,bases.sha256,boe,now)];
}
