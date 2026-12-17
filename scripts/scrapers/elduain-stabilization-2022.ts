import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='elduain-stabilization-2022';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2023-12689';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2022/12/30/c2208213.pdf';
export const CORRECTION='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2023/05/03/c2303000.pdf';
const BASES_HASH='27134fe9aa5484d01ff913ed0fbd1ecf4a3dd194568c5db654308457bf999ed6';
const CORRECTION_HASH='258210879129d52de2b811728556fbd4397434ecb9dbc9ace0f30e1d95109e71';

export function parseElduainStabilization2022(boeHtml:string,basesText:string,basesHash:string,correctionText:string,correctionHash:string,now:string):Call[]{
  const boe=clean(load(boeHtml)('body').text());
  const bases=clean(basesText),correction=clean(correctionText);
  if(basesHash!==BASES_HASH||correctionHash!==CORRECTION_HASH
    ||!boe.includes('BOE-A-2023-12689')||!boe.includes('Ayuntamiento de Elduain')
    ||!boe.includes('Una plaza de Auxiliar Administrativo')||!boe.includes('Una plaza de Trabajadora Social')
    ||!boe.includes('Una plaza de Oficial de Operario de Servicios')||!boe.includes('veinte días hábiles')
    ||!bases.includes('AYUNTAMIENTO DE ELDUAIN')||!bases.includes('AUXILIAR ADMINISTRATIVO DE SECRETARIA/INTERVENCIÓN')
    ||!bases.includes('OFICIAL OPERARIO DE SERVICIOS')||!bases.includes('TRABAJADORA SOCIAL')
    ||!bases.includes('DIPLOMATURA EN TRABAJO SOCIAL O GRADO EN')
    ||!correction.includes('AYUNTAMIENTO DE ELDUAIN')||!correction.includes('Agrupada con el Ayuntamiento de Berastegi 40 %'))
    throw new Error('Elduain: revisar BOE, bases y corrección de la estabilización 2022');

  const details=[
    {key:'auxiliar-administrativo',title:'Auxiliar Administrativo/a · estabilización 2022',category:'Administración' as const,group:'C2' as const,education:'Enseñanza secundaria obligatoria o equivalente.',qualification:['eso'] as Call['acceptedQualifications'],level:'C1' as const,extra:''},
    {key:'oficial-operario-servicios',title:'Oficial Operario/a de Servicios · estabilización 2022',category:'Servicios' as const,group:'E' as const,education:'Enseñanza secundaria obligatoria o equivalente.',qualification:['eso'] as Call['acceptedQualifications'],level:'B2' as const,extra:''},
    {key:'trabajadora-social',title:'Trabajador/a Social · estabilización 2022',category:'Servicios' as const,group:'A2' as const,education:'Diplomatura o grado en Trabajo Social.',qualification:['trabajo-social'] as Call['acceptedQualifications'],level:'C1' as const,extra:' Puesto de dedicación del 14,28 %, agrupado con el Ayuntamiento de Berastegi al 40 % según la corrección del BOG 84/2023.'},
  ];
  return details.map(item=>{
    const call=baseCall(SOURCE,BOE,now,'Euskadi');
    call.id=stableId(SOURCE,item.key);call.title=item.title;
    call.organization='Ayuntamiento de Elduain';call.location='Elduain';call.province='Gipuzkoa';
    call.category=item.category;call.group=item.group;call.places=1;
    call.educationText=item.education;call.acceptedQualifications=item.qualification;
    call.language={name:'euskera',level:item.level};call.languageStatus='known';
    call.requirements=[item.education,`Perfil lingüístico ${item.level==='B2'?'2':'3'} de euskera preceptivo.`];
    call.deadline=null;call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
    call.description=`Plaza histórica de estabilización por concurso de méritos en turno libre. El BOE de 30/05/2023 abrió veinte días hábiles de solicitud desde el día siguiente; no se calcula el último día. La inscripción está cerrada.${item.extra} Las bases no contienen temario de oposición. Esta ficha no acredita vacantes actuales ni cubre otras convocatorias municipales.`;
    call.documents=[
      {title:'BOE-A-2023-12689 · convocatoria y plazo',url:BOE,kind:'guia',checkedAt:now,sha256:hash(boeHtml)},
      {title:'BOG 247/2022 · bases generales y específicas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
      {title:'BOG 84/2023 · corrección de la dedicación de Trabajo Social',url:CORRECTION,kind:'guia',checkedAt:now,sha256:correctionHash},
    ];
    call.sourceHash=hash(basesHash+correctionHash+hash(boeHtml));
    return callSchema.parse(call);
  });
}

export async function scrapeElduainStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  const boe=await client.text(BOE);
  const bases=await pdfText(client,BASES);
  const correction=await pdfText(client,CORRECTION);
  return parseElduainStabilization2022(boe,bases.text,bases.sha256,correction.text,correction.sha256,now);
}
