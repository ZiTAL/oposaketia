import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='ribera-alta-peon-2025';
export const BASES='https://www.araba.eus/botha/Boletines/2025/063/2025_063_01538_C.pdf';
const BASES_HASH='92cb267b58cfe321ad67980e1335f90c1d5021d18c91063218a30a6cb9bed21c';

export function parseRiberaAltaPeon2025(text:string,sha256:string,now:string):Call{
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('AYUNTAMIENTO DE RIBERA ALTA')
    ||!content.includes('2025-01538')
    ||!content.includes('bolsa de trabajo temporal de peón')
    ||!content.includes('El sistema de selección será mediante concurso')
    ||!content.includes('Estar en posesión del certificado de escolaridad')
    ||!content.includes('Tener en vigor el permiso de conducción B')
    ||!content.includes('P. L 1 no preceptivo')
    ||!content.includes('diez días hábiles'))
    throw new Error('Erriberagoitiko 2025eko peoiaren oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'peon-2025');
  call.title='Peón · bolsa de trabajo temporal';
  call.organization='Ayuntamiento de Ribera Alta';
  call.location='Ribera Alta/Erriberagoitia';call.province='Araba / Álava';
  call.category='Servicios';call.places=null;
  call.educationText='Certificado de escolaridad.';
  call.acceptedQualifications=[];
  call.requirements=['Certificado de escolaridad.','Permiso de conducción B en vigor.'];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Bolsa temporal de peón por concurso de méritos. El puesto tiene perfil lingüístico 1 no preceptivo; el euskera B1 se valora como mérito. Las bases dan diez días hábiles desde el día siguiente a su publicación en el BOTHA del 6 de junio de 2025. El plazo de inscripción terminó; no se calcula un último día absoluto. No se publica número fijo de plazas ni temario de examen. Esta fuente cubre solo la convocatoria histórica, no otros procesos municipales ni vacantes actuales.';
  call.documents=[{title:'BOTHA 63/2025, anuncio 2025-01538 · convocatoria y bases',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(text);
  return callSchema.parse(call);
}

export async function scrapeRiberaAltaPeon2025(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseRiberaAltaPeon2025(bases.text,bases.sha256,now)];
}
