import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,htmlText,pdfText,stableId} from './shared';

const SOURCE='moreda-stabilization-2022';
export const BASES='https://www.araba.eus/BOTHA/Boletines/2022/147/2022_147_03538_C.pdf';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2024-17157';
const BASES_HASH='ebc23b2d3333d57a7aec72a79f3901241ad28fb43c26f5b3ecad3bab319f9d99';

export function parseMoredaStabilization2022(basesText:string,basesHash:string,boeHtml:string,now:string):Call[]{
  const bases=clean(basesText);
  const boe=htmlText(boeHtml);
  if(basesHash!==BASES_HASH
    ||!bases.includes('AYUNTAMIENTO DE MOREDA DE ÁLAVA')
    ||!bases.includes('2022-03538')
    ||!bases.includes('Número de plazas a jornada parcial: 1')
    ||!bases.includes('Número de plazas a jornada completa: 1')
    ||!bases.includes('FP1, graduación en educación secundaria o título equivalente')
    ||!bases.includes('Certificado de escolaridad, grupo E / agrupaciones profesionales')
    ||!bases.includes('Perfil lingüístico y fecha de preceptividad: 1, fecha preceptividad 31 de diciembre de 2017')
    ||!bases.includes('Perfil lingüístico y fecha de preceptividad: 1, sin fecha de preceptividad')
    ||!bases.includes('no se formará una bolsa de trabajo')
    ||!boe.includes('BOE-A-2024-17157')
    ||!boe.includes('Un puesto de Auxiliar administrativo')
    ||!boe.includes('Un puesto de Operario/a de limpieza')
    ||!boe.includes('Un puesto de Operario/a de servicios')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Moredako egonkortze-deialdia edo oinarriak berrikusi behar dira');

  const posts=[
    {key:'admin',title:'Auxiliar administrativo/a',group:'C2',category:'Administración' as const,education:'FP1, graduación en educación secundaria o título equivalente.',qualifications:['eso','fp-medio'] as Call['acceptedQualifications'],detail:'Jornada parcial. Perfil lingüístico 1 con fecha de preceptividad 31/12/2017.'},
    {key:'cleaning',title:'Operario/a de limpieza',group:'E',category:'Servicios' as const,education:'Certificado de escolaridad o título equivalente.',qualifications:[] as Call['acceptedQualifications'],detail:'Jornada parcial. Perfil lingüístico 1 sin fecha de preceptividad; los títulos superiores figuran como méritos.'},
    {key:'services',title:'Operario/a de servicios públicos',group:'E',category:'Servicios' as const,education:'Certificado de escolaridad.',qualifications:[] as Call['acceptedQualifications'],detail:'Jornada completa. Perfil lingüístico 1 sin fecha de preceptividad; los certificados profesionales enumerados figuran como méritos.'},
  ];
  return posts.map(post=>{
    const call=baseCall(SOURCE,BASES,now,'Euskadi');
    call.id=stableId(SOURCE,post.key);
    call.title=post.title;call.organization='Ayuntamiento de Moreda de Álava';
    call.location='Moreda de Álava/Moreda Araba';call.province='Araba / Álava';
    call.category=post.category;call.group=post.group;call.places=1;
    call.educationText=post.education;call.acceptedQualifications=post.qualifications;
    call.requirements=post.key==='admin'?[post.education,'Euskera, perfil lingüístico 1 obligatorio (preceptivo desde 31/12/2017).']:[post.education];
    call.language=post.key==='admin'?{name:'euskera',level:'B1'}:null;
    call.languageStatus='known';
    call.deadline=null;call.status='Cerrada';
    call.description=`Plaza de estabilización excepcional por concurso de méritos. ${post.detail} El BOE abrió un plazo de veinte días hábiles desde el día siguiente a su publicación el 21/08/2024; no se calcula un último día absoluto. Las bases no establecen temario de examen ni bolsa de trabajo. Esta fuente cubre sólo estos tres puestos históricos.`;
    call.sourceHash=hash(basesText+boeHtml);
    call.documents=[
      {title:'BOTHA 147/2022, anuncio 2022-03538 · convocatoria y bases',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
      {title:'BOE-A-2024-17157 · extracto y plazo',url:BOE,kind:'bases',checkedAt:now,sha256:hash(boeHtml)},
    ];
    return callSchema.parse(call);
  });
}

export async function scrapeMoredaStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  const boe=await client.text(BOE);
  return parseMoredaStabilization2022(bases.text,bases.sha256,boe,now);
}
