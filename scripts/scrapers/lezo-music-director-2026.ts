import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='lezo-music-director-2026';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2026/09/01/c2605728.pdf';
const BASES_HASH='5050c2ddc970b4a22f42f59b4f71ba5003903af3cf1ec6f1bf688d6696a6bf6b';

export function parseLezoMusicDirector2026(text:string,sha256:string,now:string):Call{
  const bases=clean(text);
  if(sha256!==BASES_HASH
    ||!bases.includes('AYUNTAMIENTO DE LEZO')
    ||!bases.includes('EK\\CV GAO-I-2026-05728')
    ||!bases.includes('una (1) plaza de director/a de la Escuela')
    ||!bases.includes('A2 y trae causa de un puesto denominado director/a')
    ||!bases.includes('Grado en Enseñanzas Artísticas Supe-')
    ||!bases.includes('3 preceptivo, con fecha de preceptividad vencida')
    ||!bases.includes('plazo de 20 días hábiles')
    ||!bases.includes('TEMARIO GENERAL')
    ||!bases.includes('TEMARIO ESPECÍFICO')
    ||!bases.includes('90. Real Decreto Legislativo 1/1996'))
    throw new Error('Lezoko 2026ko Musika Eskolako zuzendariaren oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'gao-2026-05728');
  call.title='Director/a de la Escuela de Música · concurso-oposición libre 2026';
  call.organization='Ayuntamiento de Lezo';
  call.location='Lezo';call.province='Gipuzkoa';
  call.category='Educación';call.group='A2';call.places=1;
  call.educationText='Grado en Enseñanzas Artísticas Superiores de Música o Danza, título homologado o una de las titulaciones equivalentes detalladas en las bases.';
  call.acceptedQualifications=[];
  call.requirements=[call.educationText,'Perfil lingüístico 3 de euskera (C1), preceptivo; puede acreditarse en la prueba del proceso selectivo.'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.syllabusUrl=BASES;
  call.description='Una plaza de funcionario/a de carrera de director/a de la Escuela de Música mediante concurso-oposición libre. El anexo I publica un temario general y específico de 90 temas; consúltese el PDF íntegro para el texto de cada tema. Las bases fijan 20 días hábiles desde el día siguiente a la publicación del extracto en el BOE; el plazo histórico está cerrado y no se calcula un último día absoluto. Las bases prevén una bolsa de empleo, sin garantizar nombramientos adicionales. Esta ficha cubre solo la convocatoria GAO-I-2026-05728, no los demás procesos municipales ni las vacantes actuales.';
  call.documents=[{title:'BOG 165/2026, GAO-I-2026-05728 · convocatoria, bases y anexo I',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(sha256);
  return callSchema.parse(call);
}

export async function scrapeLezoMusicDirector2026(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseLezoMusicDirector2026(bases.text,bases.sha256,now)];
}
