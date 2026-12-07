import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,htmlText,pdfText,stableId} from './shared';

const SOURCE='valdegovia-stabilization-2022';
export const BASES='https://www.araba.eus/botha/Boletines/2022/145/2022_145_03427_C.pdf';
export const CORRECTION='https://www.araba.eus/botha/Boletines/2022/150/2022_150_03647_C.pdf';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2023-9570';
const BASES_HASH='ded6b4d49025ae163afeaf447469ffc22a2dc469d43b14ffa8942c83b86e4182';
const CORRECTION_HASH='dd87f24add6affefe237d185e4b32d771e30cc3813387440a3da98955ec49696';

export function parseValdegoviaStabilization2022(basesText:string,basesHash:string,correctionText:string,correctionHash:string,boeHtml:string,now:string):Call[]{
  const bases=clean(basesText);
  const correction=clean(correctionText);
  const boe=htmlText(boeHtml);
  if(basesHash!==BASES_HASH || correctionHash!==CORRECTION_HASH
    ||!bases.includes('AYUNTAMIENTO DE VALDEGOVÍA')
    ||!bases.includes('2022-03427')
    ||!bases.includes('Se convoca 1 plaza de auxiliar administrativo de gestión para las juntas administrativas')
    ||!bases.includes('Se convocan 2 plazas de administrativo, grupo C1')
    ||!bases.includes('Administrativo/a de la Biblioteca municipal (C1)')
    ||!bases.includes('Administrativo/a del Patronato de Turismo')
    ||!bases.includes('Monitor acuático y socorrista')
    ||!bases.includes('Conserje del Colegio público')
    ||!bases.includes('Título de Graduado en Educación Secundaria Obligatoria, o equivalente')
    ||!bases.includes('Título de Bachiller o Técnico')
    ||!bases.includes('título de graduado escolar, o equivalente')
    ||!bases.includes('Perfil lingüístico, 2 con fecha de preceptividad 31 de diciembre de 2016')
    ||!correction.includes('2022-03647')
    ||!correction.includes('https://epeope2023.araba.eus/es/izapidetu/aytovaldegovia')
    ||!boe.includes('BOE-A-2023-9570')
    ||!boe.includes('Una plaza para la gestión de las Juntas Administrativas')
    ||!boe.includes('Una plaza de encargado/a de la gestión de la Biblioteca municipal')
    ||!boe.includes('Una plaza de encargado/a de la gestión de la Oficina de Turismo')
    ||!boe.includes('Una plaza de socorrista y monitor acuático')
    ||!boe.includes('Una plaza de conserje del Colegio Público')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Valdegovíako egonkortze-deialdia edo oinarriak berrikusi behar dira');

  const posts=[
    {key:'juntas',title:'Auxiliar administrativo/a · juntas administrativas',group:'C2',category:'Administración' as const,education:'Título de Graduado en Educación Secundaria Obligatoria o equivalente.',qualifications:['eso'] as Call['acceptedQualifications'],language:null,detail:'Perfil lingüístico 2 sin fecha de preceptividad; no es requisito obligatorio.'},
    {key:'biblioteca',title:'Administrativo/a · biblioteca municipal',group:'C1',category:'Administración' as const,education:'Título de Bachiller o Técnico.',qualifications:['bachiller','fp-medio'] as Call['acceptedQualifications'],language:null,detail:'Perfil lingüístico 2 sin fecha de preceptividad; no es requisito obligatorio.'},
    {key:'turismo',title:'Administrativo/a · oficina de turismo',group:'C1',category:'Administración' as const,education:'Título de Bachiller o Técnico.',qualifications:['bachiller','fp-medio'] as Call['acceptedQualifications'],language:null,detail:'Perfil lingüístico 2 sin fecha de preceptividad; no es requisito obligatorio.'},
    {key:'socorrista',title:'Monitor/a acuático/a y socorrista',group:'AP',category:'Servicios' as const,education:'Título de Graduado Escolar o equivalente.',qualifications:['eso'] as Call['acceptedQualifications'],language:null,detail:'Perfil lingüístico 2 sin fecha de preceptividad; no es requisito obligatorio.'},
    {key:'conserje',title:'Conserje del colegio público',group:'AP',category:'Servicios' as const,education:'Título de Graduado Escolar o equivalente.',qualifications:['eso'] as Call['acceptedQualifications'],language:{name:'euskera' as const,level:'B2' as const},detail:'Perfil lingüístico 2 preceptivo desde el 31/12/2016.'},
  ];
  return posts.map(post=>{
    const call=baseCall(SOURCE,BASES,now,'Euskadi');
    call.id=stableId(SOURCE,post.key);
    call.title=post.title;call.organization='Ayuntamiento de Valdegovía';
    call.location='Valdegovía/Gaubea';call.province='Araba / Álava';
    call.category=post.category;call.group=post.group;call.places=1;
    call.educationText=post.education;call.acceptedQualifications=post.qualifications;
    call.requirements=[post.education,...(post.language?['Euskera, perfil lingüístico 2 obligatorio (preceptivo desde 31/12/2016).']:[])];
    call.language=post.language;call.languageStatus='known';
    call.deadline=null;call.status='Cerrada';
    call.description=`Plaza laboral de estabilización excepcional por concurso de méritos. ${post.detail} El BOE publicó la convocatoria el 19/04/2023 y fijó veinte días hábiles desde el día siguiente a su publicación en el BOTHA; no se calcula un último día absoluto. La corrección del BOTHA 150/2022 rectificó la dirección de la sede electrónica, no las plazas. No hay temario de examen. Esta fuente cubre sólo estos cinco puestos históricos, no otras convocatorias ni vacantes actuales.`;
    call.sourceHash=hash(basesText+correctionText+boeHtml);
    call.documents=[
      {title:'BOTHA 145/2022, anuncio 2022-03427 · bases generales y específicas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
      {title:'BOTHA 150/2022, anuncio 2022-03647 · corrección de sede electrónica',url:CORRECTION,kind:'bases',checkedAt:now,sha256:correctionHash},
      {title:'BOE-A-2023-9570 · convocatoria y plazo',url:BOE,kind:'bases',checkedAt:now,sha256:hash(boeHtml)},
    ];
    return callSchema.parse(call);
  });
}

export async function scrapeValdegoviaStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  const correction=await pdfText(client,CORRECTION);
  const boe=await client.text(BOE);
  return parseValdegoviaStabilization2022(bases.text,bases.sha256,correction.text,correction.sha256,boe,now);
}
