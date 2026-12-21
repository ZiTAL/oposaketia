import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseBonLocalArticle,parseBonLocalSummary} from './bon-local';
import {clean,stableId} from './shared';

const SOURCE='santacara-services-2025';
const bulletin={url:'https://bon.navarra.es/es/inicio/-/sumario/2025/202',year:2025,number:202,publishedAt:'2025-10-09'};
export const SANTACARA_BASES='https://bon.navarra.es/es/anuncio/-/texto/2025/202/22';
const title='Convocatoria para la provisión, mediante concurso-oposición, de 2 plazas de empleado de servicios múltiples';

export function parseSantacaraServices2025(summary:string,article:string,now:string):Call[]{
  const item=parseBonLocalSummary(summary,bulletin).find(row=>row.url===SANTACARA_BASES&&row.issuer==='SANTACARA'&&row.title===title);
  if(!item)throw new Error('Santacara BON summary changed');
  const $=load(article),paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get(),legalText=paragraphs.join('\n');
  if(!legalText.includes('La plazas ofertadas se cubrirán por turno libre')
    ||!legalText.includes('Puesto 4: empleado servicios múltiples. Régimen jurídico: funcionarial. Nivel D.')
    ||!legalText.includes('Puesto 5: empleado servicios múltiples. Régimen jurídico: laboral. Nivel E.')
    ||!legalText.includes('Nivel D: título de Graduado Escolar, Formación Profesional de primer grado o equivalente')
    ||!legalText.includes('Nivel E: Certificado de Escolaridad o equivalente')
    ||!legalText.includes('carnet de conducir clase B')
    ||!legalText.includes('30 días naturales, contados a partir del siguiente')
    ||!legalText.includes('15.–Temario.'))throw new Error('Santacara 2025 bases changed');
  const base=parseBonLocalArticle(article,item,now);
  if(!base)throw new Error('Santacara BON call could not be verified');
  const topics=paragraphs.filter(p=>/^Tema \d+[.–-]/.test(p));
  if(topics.length!==14||!topics[0].startsWith('Tema 1.–El Municipio de Santacara:')||!topics[13].startsWith('Tema 14.–Ordenanza municipal sobre parada'))throw new Error('Santacara syllabus changed');
  return ([
    {key:'D',group:'D',education:'Graduado Escolar, Formación Profesional de primer grado o equivalente.',qualifications:['eso','fp-medio'],regime:'funcionarial'},
    {key:'E',group:'E',education:'Certificado de Escolaridad o equivalente.',qualifications:[],regime:'laboral fijo'},
  ] as const).map(post=>{
    const call:Call={...base,id:stableId(SOURCE,`${SANTACARA_BASES}#${post.key}`),sourceId:SOURCE,
      title:`Empleado/a de servicios múltiples, nivel ${post.group} (${post.regime})`,organization:'Ayuntamiento de Santacara',location:'Santacara',
      group:post.group,places:1,status:'Cerrada',deadline:null,educationText:post.education,acceptedQualifications:[...post.qualifications],
      requirements:[post.education,'Carnet de conducir clase B.'],topics,syllabusUrl:SANTACARA_BASES,
      description:`Una plaza ${post.regime} de servicios múltiples, nivel ${post.group}, por concurso-oposición en turno libre. El BON del 09/10/2025 abrió un plazo de 30 días naturales; el proceso histórico está cerrado. Temario común de 14 temas. Esta fuente cubre sólo esta convocatoria, no otros procesos ni vacantes actuales.`,
      sourceHash:hash(`${legalText}\n${post.key}`)};
    return callSchema.parse(call);
  });
}

export async function scrapeSantacaraServices2025(client:OfficialClient,now:string):Promise<Call[]>{
  return parseSantacaraServices2025(await client.text(bulletin.url),await client.text(SANTACARA_BASES),now);
}
