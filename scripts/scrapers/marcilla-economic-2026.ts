import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseBonLocalArticle,parseBonLocalSummary} from './bon-local';
import {clean,stableId} from './shared';

const SOURCE='marcilla-economic-2026';
const bulletin={url:'https://bon.navarra.es/es/boletin/-/sumario/2026/226',year:2026,number:226,publishedAt:'2026-11-12'};
export const MARCILLA_BASES='https://bon.navarra.es/es/anuncio/-/texto/2026/226/27';
const title='Oposición de una plaza de técnico/a de grado medio del Área Económica';
const education='Diplomatura o grado universitario en Administración y Dirección de Empresas, o equivalente; se admiten titulaciones de nivel superior.';

export function parseMarcillaEconomic2026(summary:string,article:string,now:string):Call{
  const item=parseBonLocalSummary(summary,bulletin).find(row=>row.url===MARCILLA_BASES&&row.issuer==='MARCILLA'&&row.title===title);
  if(!item)throw new Error('Marcillako BON deialdiaren identitatea aldatu da');
  const $=load(article),paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get();
  const legalText=paragraphs.join('\n');
  if(!legalText.includes('una plaza de técnico/a de grado medio del Área Económica del Ayuntamiento de Marcilla, en régimen funcionarial')
    ||!legalText.includes('plaza 01-06')
    ||!legalText.includes('título de diplomado/a o graduado/a universitario/a en Administración y Dirección de Empresas, o equivalente')
    ||!legalText.includes('plazo de treinta días naturales')
    ||!legalText.includes('ANEXO II.–TEMARIO'))throw new Error('Marcillako 2026ko oinarriak aldatu dira');
  const call=parseBonLocalArticle(article,item,now);
  if(!call||call.topics.length!==35||!call.topics[0].startsWith('Tema 1.')||!call.topics[34].startsWith('Tema 35.'))
    throw new Error('Marcillako 35 gaiak ezin izan dira egiaztatu');
  call.id=stableId(SOURCE,MARCILLA_BASES);call.sourceId=SOURCE;
  call.organization='Ayuntamiento de Marcilla';call.location='Marcilla';
  call.group='B';call.places=1;call.status='Cerrada';call.deadline=null;
  call.educationText=education;call.acceptedQualifications=['ade'];call.requirements=[education];
  call.description='Plaza funcionarial de nivel B, por oposición, con lista de contratación temporal para quienes no obtengan plaza. Bases publicadas en el BON el 12/11/2026; plazo de treinta días naturales desde el día siguiente, prorrogable si termina en día inhábil. Proceso cerrado; no se calcula aquí una fecha absoluta de cierre. Esta fuente cubre sólo esta convocatoria.';
  call.sourceHash=hash(legalText);
  return callSchema.parse(call);
}

export async function scrapeMarcillaEconomic2026(client:OfficialClient,now:string):Promise<Call[]>{
  const summary=await client.text(bulletin.url);
  const article=await client.text(MARCILLA_BASES);
  return [parseMarcillaEconomic2026(summary,article,now)];
}
