import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='arminon-stabilization-2022';
export const BASES='https://www.araba.eus/botha/Boletines/2022/145/2022_145_03428_C.pdf';
const BASES_HASH='f572257afe42b24602348b297a84f9b9f90ea68de0781e6ef803d2fb93409743';

export function parseArminonStabilization2022(text:string,sha256:string,now:string):Call[]{
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('AYUNTAMIENTO DE ARMIÑÓN')
    ||!content.includes('2022-03428')
    ||!content.includes('Se convocan 1 PLAZA de la subescala administrativo')
    ||!content.includes('se exige la titulación de Bachillerato, técnico o equivalente')
    ||!content.includes('PL: 1 31/12/2022')
    ||!content.includes('Se convocan 1 plaza de la subescala subalterno')
    ||!content.includes('se exige la titulación de certificado de escolaridad o equivalente')
    ||!content.includes('PL1 - Sin preceptividad')
    ||!content.includes('El proceso de la convocatoria excepcional de estabilización de empleo temporal de larga duración')
    ||!content.includes('se articulará en base al sistema de concurso')
    ||!content.includes('Deberán presentarse en el plazo de veinte (20) días hábiles'))
    throw new Error('Armiñón: revisar las bases de estabilización de 2022');

  const posts=[
    {key:'administrativo',title:'Administrativo/a · estabilización 2022',group:'C1',category:'Administración' as const,education:'Bachillerato, técnico o equivalente.',qualifications:['bachiller','fp-medio'] as Call['acceptedQualifications'],language:{name:'euskera' as const,level:'A2' as const},requirements:['Bachillerato, técnico o equivalente.','Euskera, perfil lingüístico 1 preceptivo desde el 31/12/2022.'],detail:'Plaza funcionarial; perfil lingüístico 1 con fecha de preceptividad 31/12/2022.'},
    {key:'subalterno',title:'Subalterno/a · estabilización 2022',group:'AP',category:'Servicios' as const,education:'Certificado de escolaridad o equivalente.',qualifications:[] as Call['acceptedQualifications'],language:null,requirements:['Certificado de escolaridad o equivalente.'],detail:'Plaza laboral al 30 % de jornada; perfil lingüístico 1 sin fecha de preceptividad.'},
  ];
  return posts.map(post=>{
    const call=baseCall(SOURCE,BASES,now,'Euskadi');
    call.id=stableId(SOURCE,post.key);
    call.title=post.title;call.organization='Ayuntamiento de Armiñón';
    call.location='Armiñón';call.province='Araba / Álava';
    call.category=post.category;call.group=post.group;call.places=1;
    call.educationText=post.education;call.acceptedQualifications=post.qualifications;
    call.requirements=post.requirements;call.language=post.language;call.languageStatus='known';
    call.deadline=null;call.status='Cerrada';
    call.description=`Plaza de turno libre por concurso de méritos en la estabilización excepcional de 2022. ${post.detail} El BOE-A-2023-7986 publicó el extracto el 29/03/2023 y abrió veinte días hábiles desde el día siguiente; no se calcula un último día absoluto. No hay temario de examen. Esta fuente cubre sólo estas dos plazas históricas, no otros procesos municipales ni vacantes actuales.`;
    call.sourceHash=hash(text);
    call.documents=[{title:'BOTHA 145/2022, anuncio 2022-03428 · convocatoria y bases generales y específicas',url:BASES,kind:'bases',checkedAt:now,sha256}];
    return callSchema.parse(call);
  });
}

export async function scrapeArminonStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return parseArminonStabilization2022(bases.text,bases.sha256,now);
}
