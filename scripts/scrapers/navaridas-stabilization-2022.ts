import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,htmlText,pdfText,stableId} from './shared';

const SOURCE='navaridas-stabilization-2022';
export const BASES='https://www.araba.eus/botha/Boletines/2022/143/2022_143_03400_C.pdf';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2023-7990';
const BASES_HASH='a5eed7b4115a8433c6af0f8730b421d0ed7cd6465e5ee67ce92f6d76977e0b7e';

export function parseNavaridasStabilization2022(basesText:string,basesHash:string,boeHtml:string,now:string):Call[]{
  const bases=clean(basesText);
  const boe=htmlText(boeHtml);
  if(basesHash!==BASES_HASH
    ||!bases.includes('AYUNTAMIENTO DE NAVARIDAS')
    ||!bases.includes('2022-03400')
    ||!bases.includes('Perfil lingüístico 2 (fecha preceptividad: 1 de mayo de 2016)')
    ||!bases.includes('Graduado escolar, FP primer grado o equivalente')
    ||!bases.includes('Operario de servicios')
    ||!bases.includes('múltiples')
    ||!bases.includes('Perfil lingüístico 1, sin fecha de preceptividad')
    ||!bases.includes('certificado de escolaridad o equivalente')
    ||!boe.includes('BOE-A-2023-7990')
    ||!boe.includes('Una plaza de Auxiliar administrativo')
    ||!boe.includes('Una plaza de Oficial de segunda')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Navaridasko egonkortze-deialdia edo oinarriak berrikusi behar dira');

  const posts=[
    {key:'admin',title:'Auxiliar administrativo/a',group:'C2',category:'Administración' as const,education:'Graduado escolar, FP de primer grado o equivalente.',qualifications:['eso','fp-medio'] as Call['acceptedQualifications'],requirements:['Graduado escolar, FP de primer grado o equivalente.','Euskera, perfil lingüístico 2 obligatorio (preceptivo desde 01/05/2016).'],language:{name:'euskera' as const,level:'B2' as const},detail:'Perfil lingüístico 2 con fecha de preceptividad 01/05/2016.'},
    {key:'services',title:'Operario/a de servicios múltiples (oficial de segunda)',group:'E',category:'Servicios' as const,education:'Certificado de escolaridad o equivalente.',qualifications:[] as Call['acceptedQualifications'],requirements:['Certificado de escolaridad o equivalente.'],language:null,detail:'Perfil lingüístico 1 sin fecha de preceptividad; no es requisito obligatorio.'},
  ];
  return posts.map(post=>{
    const call=baseCall(SOURCE,BASES,now,'Euskadi');
    call.id=stableId(SOURCE,post.key);
    call.title=post.title;call.organization='Ayuntamiento de Navaridas';
    call.location='Navaridas';call.province='Araba / Álava';
    call.category=post.category;call.group=post.group;call.places=1;
    call.educationText=post.education;call.acceptedQualifications=post.qualifications;
    call.requirements=post.requirements;call.language=post.language;call.languageStatus='known';
    call.deadline=null;call.status='Cerrada';
    call.description=`Plaza laboral fija de estabilización excepcional por concurso de méritos. ${post.detail} El BOE abrió un plazo de veinte días hábiles desde el día siguiente a su publicación el 29/03/2023; no se calcula el último día absoluto. Las bases no establecen temario de examen. Esta fuente cubre sólo estos dos puestos históricos, no otros procesos municipales ni vacantes actuales.`;
    call.sourceHash=hash(basesText+boeHtml);
    call.documents=[
      {title:'BOTHA 143/2022, anuncio 2022-03400 · bases generales y específicas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
      {title:'BOE-A-2023-7990 · extracto y plazo',url:BOE,kind:'bases',checkedAt:now,sha256:hash(boeHtml)},
    ];
    return callSchema.parse(call);
  });
}

export async function scrapeNavaridasStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  const boe=await client.text(BOE);
  return parseNavaridasStabilization2022(bases.text,bases.sha256,boe,now);
}
