import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='elburgo-compostador-2025';
export const BASES='https://www.araba.eus/BOTHA/Boletines/2025/119/2025_119_02974_C.pdf';
const BASES_HASH='9b390c45ff9a101f4da61dd3f42fe3aca515bdd95837278ef4773e0590382cc8';

export function parseElburgoCompostador2025(text:string,sha256:string,now:string):Call{
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('AYUNTAMIENTO DE ELBURGO')
    ||!content.includes('2025-02974')
    ||!content.includes('Decreto de Alcaldía 138/2025')
    ||!content.includes('BOLSA DE TRABAJO DE PEÓN-COMPOSTADOR')
    ||!content.includes('Perfil Lingüístico: P. L 1 no preceptivo')
    ||!content.includes('El sistema de selección será mediante concurso')
    ||!content.includes('Titulación de compostaje nivel 2')
    ||!content.includes('Estar en posesión del certificado de escolaridad')
    ||!content.includes('Tener en vigor el permiso de conducción B')
    ||!content.includes('diez días hábiles'))
    throw new Error('Burgeluko 2025eko peoi-konpostatzailearen oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'peon-compostador-2025');
  call.title='Peón-compostador · bolsa de trabajo temporal';
  call.organization='Ayuntamiento de Elburgo';
  call.location='Elburgo/Burgelu';call.province='Araba / Álava';
  call.category='Servicios';call.places=null;
  call.educationText='Certificado de escolaridad y titulación de compostaje nivel 2.';
  call.acceptedQualifications=[];
  call.requirements=['Certificado de escolaridad.','Titulación de compostaje nivel 2.','Permiso de conducción B en vigor.'];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Bolsa temporal de peón-compostador por concurso. El puesto tiene perfil lingüístico 1 no preceptivo; el euskera B1 se valora como mérito. Las bases dan diez días hábiles desde el día siguiente a su publicación en el BOTHA del 20 de octubre de 2025. El plazo de inscripción está vencido; no se calcula un último día absoluto. No se publica número fijo de plazas ni temario de examen. Esta fuente cubre solo la convocatoria histórica, no otros procesos municipales ni vacantes actuales.';
  call.documents=[{title:'BOTHA 119/2025, anuncio 2025-02974 · convocatoria y bases',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(text);
  return callSchema.parse(call);
}

export async function scrapeElburgoCompostador2025(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseElburgoCompostador2025(bases.text,bases.sha256,now)];
}
