import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,htmlText,pdfText,stableId} from './shared';

const SOURCE='urkabustaiz-stabilization-2022';
export const BASES='https://www.araba.eus/botha/Boletines/2022/147/2022_147_03517_C.pdf';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2023-13252';
const BASES_HASH='9cb1295abd96029bec46c875753312019726f3c280bdeae209ae3c1b49cb6e5d';

export function parseUrkabustaizStabilization2022(basesText:string,basesHash:string,boeHtml:string,now:string):Call[]{
  const bases=clean(basesText),boe=htmlText(boeHtml);
  if(basesHash!==BASES_HASH
    ||!bases.includes('2022-03517')
    ||!bases.includes('AYUNTAMIENTO DE URKABUSTAIZ')
    ||!bases.includes('Se convocan 1 plaza de la subescala auxiliar (C2)')
    ||!bases.includes('Fecha de preceptividad: 20 de julio de 1996')
    ||!bases.includes('Graduado Escolar, Formación Profesional de primer grado o equivalente')
    ||!bases.includes('Se convocan 1 plaza de la subescala de Administrativo')
    ||!bases.includes('1 BIBLIOTECARIA C1')
    ||!bases.includes('Fecha preceptividad: 27 de febrero de 1993')
    ||!bases.includes('se exige la titulación de Bachiller, Técnico o equivalente')
    ||!bases.includes('Del presente proceso selectivo no se creará bolsa de empleo')
    ||!boe.includes('BOE-A-2023-13252')
    ||!boe.includes('Una plaza de Auxiliar Administrativo/a')
    ||!boe.includes('Una plaza de Bibliotecario/a')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Urkabustaiz: revisar las bases o el extracto del BOE');

  const posts=[
    {key:'auxiliar-administrativo',title:'Auxiliar administrativo/a · estabilización 2022',group:'C2',education:'Graduado Escolar, Formación Profesional de primer grado o equivalente.',qualifications:['eso','fp-medio'] as Call['acceptedQualifications'],date:'20/07/1996'},
    {key:'bibliotecario',title:'Bibliotecario/a · estabilización 2022',group:'C1',education:'Bachiller, Técnico o equivalente.',qualifications:['bachiller','fp-medio'] as Call['acceptedQualifications'],date:'27/02/1993'},
  ];
  return posts.map(post=>{
    const call=baseCall(SOURCE,BASES,now,'Euskadi');
    call.id=stableId(SOURCE,post.key);
    call.title=post.title;call.organization='Ayuntamiento de Urkabustaiz';
    call.location='Urkabustaiz';call.province='Araba / Álava';
    call.category='Administración';call.group=post.group;call.places=1;
    call.educationText=post.education;call.acceptedQualifications=post.qualifications;
    call.requirements=[post.education,`Euskera, perfil lingüístico 2 preceptivo desde el ${post.date}.`];
    call.language={name:'euskera',level:'B2'};call.languageStatus='known';
    call.deadline=null;call.status='Cerrada';
    call.description=`Plaza funcionarial de turno libre por concurso de méritos en la estabilización excepcional de 2022. El BOE publicó el extracto el 03/06/2023 y fijó veinte días hábiles desde el día siguiente; no se calcula el último día absoluto. Las bases no incluyen temario de examen ni crean bolsa de empleo. Esta fuente cubre sólo estas dos plazas históricas, no la bolsa municipal de 2023, otros procesos ni vacantes actuales.`;
    call.documents=[
      {title:'BOTHA 147/2022, anuncio 2022-03517 · bases generales y específicas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
      {title:'BOE-A-2023-13252 · extracto y plazo',url:BOE,kind:'bases',checkedAt:now,sha256:hash(boeHtml)},
    ];
    call.sourceHash=hash(basesHash+boeHtml);
    return callSchema.parse(call);
  });
}

export async function scrapeUrkabustaizStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  const boe=await client.text(BOE);
  return parseUrkabustaizStabilization2022(bases.text,bases.sha256,boe,now);
}
