import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='lanciego-stabilization-2022';
export const BASES='https://www.araba.eus/botha/Boletines/2022/144/2022_144_03405_C.pdf';
const BASES_HASH='c49a1a4fd6e48902386996c8204ce821e94ffec575325a03722c3fc50a95cd39';

export function parseLanciegoStabilization2022(text:string,sha256:string,now:string):Call[]{
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('AYUNTAMIENTO DE LANCIEGO')
    ||!content.includes('2022-03405')
    ||!content.includes('Se convoca 1 plazade Encargado/a de agencia')
    ||!content.includes('Perfil lingüístico 2;')
    ||!content.includes('fecha de preceptividad 30/01/2015')
    ||!content.includes('Se convoca 1 plazade la Operario de servicios')
    ||!content.includes('Perfil lingüístico 1 (sin fecha)')
    ||!content.includes('Graduado en educación secundaria obligatoria o equivalente')
    ||!content.includes('Deberán presentarse en el plazo de veinte (20)')
    ||!content.includes('publicación del extracto de la convocatoria en')
    ||!content.includes('el Boletín Oficial del Estado'))
    throw new Error('Lantziegoko 2022ko egonkortze-oinarriak berrikusi behar dira');

  const posts=[
    {key:'reading-agency',title:'Encargado/a de agencia de lectura',group:'C2',category:'Servicios' as const,language:{name:'euskera' as const,level:'B2' as const},requirements:['Graduado en Educación Secundaria Obligatoria o equivalente.','Euskera, perfil lingüístico 2 obligatorio (fecha de preceptividad: 30/01/2015).'],detail:'Jornada del 40%; perfil lingüístico 2 con fecha de preceptividad vencida.'},
    {key:'multi-services',title:'Operario/a de servicios múltiples',group:'E',category:'Servicios' as const,language:null,requirements:['Graduado en Educación Secundaria Obligatoria o equivalente.'],detail:'Jornada completa; perfil lingüístico 1 sin fecha de preceptividad. La prueba de euskera es voluntaria y no eliminatoria.'},
  ];
  return posts.map(post=>{
    const call=baseCall(SOURCE,BASES,now,'Euskadi');
    call.id=stableId(SOURCE,post.key);
    call.title=post.title;call.organization='Ayuntamiento de Lanciego';
    call.location='Lanciego/Lantziego';call.province='Araba / Álava';
    call.category=post.category;call.group=post.group;call.places=1;
    call.educationText='Graduado en Educación Secundaria Obligatoria o equivalente.';
    call.acceptedQualifications=['eso'];call.requirements=post.requirements;
    call.language=post.language;call.languageStatus='known';
    call.deadline=null;call.status='Cerrada';
    call.description=`Plaza laboral fija por concurso de méritos en la estabilización excepcional de 2022. ${post.detail} Las bases fijan veinte días hábiles desde el día siguiente a la publicación del extracto en el BOE (29/03/2023); el plazo histórico está cerrado y no se calcula su fecha final. No se publica temario de examen. Esta fuente cubre solo las dos plazas de este proceso histórico, no otros procesos municipales ni vacantes actuales.`;
    call.sourceHash=hash(text);
    call.documents=[{title:'BOTHA 144/2022, anuncio 2022-03405 · bases generales y específicas',url:BASES,kind:'bases',checkedAt:now,sha256}];
    return callSchema.parse(call);
  });
}

export async function scrapeLanciegoStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return parseLanciegoStabilization2022(bases.text,bases.sha256,now);
}
