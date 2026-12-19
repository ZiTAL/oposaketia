import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,htmlText,pdfText,stableId} from './shared';

const SOURCE='elvillar-stabilization-2022';
export const BASES='https://www.araba.eus/botha/Boletines/2022/144/2022_144_03403_C.pdf';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2023-7994';
const BASES_HASH='c27e6fce4c2153743e7b0d7c3f3168bf0643d76b3561b65e9468ac3b21def80f';

export function parseElvillarStabilization2022(basesText:string,basesHash:string,boeHtml:string,now:string):Call[]{
  const bases=clean(basesText),boe=htmlText(boeHtml);
  if(basesHash!==BASES_HASH
    ||!bases.includes('2022-03403')
    ||!bases.includes('AYUNTAMIENTO DE ELVILLAR')
    ||!bases.includes('Se convoca 1 plaza deAlguacil Municipal')
    ||!bases.includes('Se convocan 1 plaza de Limpiador/a municipal')
    ||!bases.includes('Nivel: 15; Titulación: Graduado en Educación')
    ||!bases.includes('lingüístico: 2; Fecha preceptividad: Sin fecha')
    ||!bases.includes('Titulación: Graduado en Educación Secundaria Obligatoria, o equivalente; Perfil lingüístico:1; Fecha preceptividad: Sin fecha')
    ||!boe.includes('BOE-A-2023-7994')
    ||!boe.includes('Una plaza de Alguacil Municipal')
    ||!boe.includes('Una plaza de Limpiador/a Municipal')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Elvillar: revisar las bases o el extracto de estabilización');

  const posts=[
    {key:'operario',title:'Alguacil municipal / operario/a de servicios múltiples',detail:'Jornada completa; perfil lingüístico 2 sin fecha de preceptividad.'},
    {key:'limpiadora',title:'Limpiador/a municipal',detail:'Jornada parcial del 88,6 %; perfil lingüístico 1 sin fecha de preceptividad.'},
  ];
  return posts.map(post=>{
    const call=baseCall(SOURCE,BASES,now,'Euskadi');
    call.id=stableId(SOURCE,post.key);
    call.title=`${post.title} · estabilización 2022`;
    call.organization='Ayuntamiento de Elvillar';
    call.location='Elvillar/Bilar';call.province='Araba / Álava';
    call.category='Servicios';call.group='E';call.places=1;
    call.educationText='Graduado en Educación Secundaria Obligatoria o equivalente.';
    call.acceptedQualifications=['eso'];call.requirements=[call.educationText];
    call.language=null;call.languageStatus='known';
    call.deadline=null;call.status='Cerrada';
    call.description=`Plaza laboral fija de turno libre por concurso de méritos en la estabilización excepcional. ${post.detail} El BOE abrió veinte días hábiles desde el día siguiente a su publicación el 29/03/2023; no se calcula el último día absoluto. No hay temario de examen. Esta fuente cubre sólo estas dos plazas históricas, no la convocatoria de socorristas de 2026, otros procesos ni vacantes actuales.`;
    call.documents=[
      {title:'BOTHA 144/2022, anuncio 2022-03403 · bases generales y específicas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
      {title:'BOE-A-2023-7994 · convocatoria y plazo',url:BOE,kind:'bases',checkedAt:now,sha256:hash(boeHtml)},
    ];
    call.sourceHash=hash(basesText+boeHtml);
    return callSchema.parse(call);
  });
}

export async function scrapeElvillarStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  const boe=await client.text(BOE);
  return parseElvillarStabilization2022(bases.text,bases.sha256,boe,now);
}
