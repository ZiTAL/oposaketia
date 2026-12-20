import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseBonLocalArticle,parseBonLocalSummary} from './bon-local';
import {clean,stableId} from './shared';

const SOURCE='berbinzana-admin-2023';
const bulletin={url:'https://bon.navarra.es/es/boletin/-/sumario/2023/233',year:2023,number:233,publishedAt:'2023-11-09'};
export const BERBINZANA_BASES='https://bon.navarra.es/es/anuncio/-/texto/2023/233/10';
export const BERBINZANA_CORRECTION='https://bon.navarra.es/es/anuncio/-/texto/2023/259/93';
const title='Convocatoria mediante oposición de una plaza de auxiliar administrativo/a, así como la creación de una relación de personas aspirantes para la contratación temporal';
const correctedEducation='Graduado en ESO, Graduado Escolar, Formación Profesional de primer grado o título declarado equivalente.';

export function parseBerbinzanaAdmin2023(summary:string,article:string,correction:string,now:string):Call{
  const item=parseBonLocalSummary(summary,bulletin).find(row=>row.url===BERBINZANA_BASES&&row.issuer==='BERBINZANA'&&row.title===title);
  if(!item)throw new Error('Berbinzanako BON deialdiaren identitatea aldatu da');
  const $=load(article),paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get();
  const legalText=paragraphs.join('\n');
  if(!legalText.includes('una plaza de auxiliar administrativo/a en régimen laboral fijo, nivel D, al servicio del Ayuntamiento de Berbinzana')
    ||!legalText.includes('treinta días naturales contados a partir del día siguiente al de su publicación')
    ||!legalText.includes('ANEXO II.–TEMARIO'))throw new Error('Berbinzanako 2023ko oinarriak aldatu dira');
  const correctionPage=load(correction),correctionText=correctionPage('p[class^="foral-"]').map((_,node)=>clean(correctionPage(node).text())).get().join('\n');
  if(!clean(correctionPage('h2').text()).includes('BOLETÍN Nº 259 - 15 de diciembre de 2023')
    ||clean(correctionPage('p.a-denominacion').text())!=='BERBINZANA'
    ||!clean(correctionPage('p.a-titulo').text()).startsWith('Corrección de errores de la convocatoria mediante oposición de una plaza')
    ||!correctionText.includes('Boletín Oficial de Navarra número 233, de 9 de noviembre de 2023')
    ||!correctionText.includes('Donde dice:')||!correctionText.includes('Debe decir:')
    ||!correctionText.includes('Hallarse en posesión del título de Graduado en ESO, Graduado Escolar, Formación Profesional de primer grado o título declarado equivalente'))
    throw new Error('Berbinzanako BON zuzenketa ezin izan da egiaztatu');
  const call=parseBonLocalArticle(article,item,now);
  if(!call||call.topics.length!==16||!call.topics[0].startsWith('Tema 1.–Los interesados')||!call.topics[15].startsWith('Tema 16.–Conceptos elementales'))
    throw new Error('Berbinzanako 16 gaiak aldatu dira');
  call.id=stableId(SOURCE,BERBINZANA_BASES);call.sourceId=SOURCE;
  call.organization='Ayuntamiento de Berbinzana';call.location='Berbinzana';
  call.group='D';call.places=1;call.status='Cerrada';call.deadline=null;
  call.educationText=correctedEducation;call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[correctedEducation];
  call.description='Plaza laboral fija de auxiliar administrativo/a, nivel D, mediante oposición, con lista de contratación temporal. Las bases se publicaron en el BON el 09/11/2023 y la titulación se corrigió en el BON el 15/12/2023. El plazo original de treinta días naturales está cerrado. Proceso histórico único; no cubre nuevas vacantes.';
  call.documents.push({title:'Corrección de las bases en el Boletín Oficial de Navarra',url:BERBINZANA_CORRECTION,kind:'bases',checkedAt:now,sha256:hash(correction)});
  call.sourceHash=hash(JSON.stringify({legalText,correctionText}));
  return callSchema.parse(call);
}

export async function scrapeBerbinzanaAdmin2023(client:OfficialClient,now:string):Promise<Call[]>{
  const summary=await client.text(bulletin.url);
  const article=await client.text(BERBINZANA_BASES);
  const correction=await client.text(BERBINZANA_CORRECTION);
  return [parseBerbinzanaAdmin2023(summary,article,correction,now)];
}
