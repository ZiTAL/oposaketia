import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseBonLocalArticle,parseBonLocalSummary} from './bon-local';
import {clean,stableId} from './shared';

const SOURCE='carcar-admin-2022';
const bulletin={url:'https://bon.navarra.es/es/boletin/-/sumario/2022/225',year:2022,number:225,publishedAt:'2022-11-14'};
export const CARCAR_BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/225/4';
const education='Bachillerato, Formación Profesional de Segundo Grado o equivalente.';

export function parseCarcarAdmin2022(summary:string,article:string,now:string):Call{
  const item=parseBonLocalSummary(summary,bulletin).find(row=>row.url===CARCAR_BASES&&row.issuer==='CÁRCAR');
  if(!item)throw new Error('Cárcarko 2022ko BON deialdia ez da aurkitu');
  const $=load(article),paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get();
  const legalText=paragraphs.join('\n');
  const tableText=$('p[class^="tablas-"]').map((_,node)=>clean($(node).text())).get().join('\n');
  if(!tableText.includes('ENTIDAD LOCAL CONVOCANTE')
    ||!tableText.includes('AYUNTAMIENTO DE CÁRCAR')
    ||!tableText.includes('1\nOficial administrativo\nC\nFuncionario\nCompleta')
    ||!tableText.includes('Oficial administrativo\n1')
    ||!tableText.includes('Bachillerato, Formación Profesional de Segundo Grado o equivalente')
    ||!tableText.includes('Bachillerato, Formación Profesional de Segundo Grado o equivalente\nNinguno\nNinguno')
    ||!legalText.includes('El plazo de presentación de solicitudes será de 15 días naturales'))
    throw new Error('Cárcarko 2022ko oinarriak aldatu dira');
  const start=paragraphs.findIndex(row=>/^6[.\-–]+Temario\.?$/i.test(row));
  const end=paragraphs.findIndex((row,index)=>index>start&&/^7[.\-–]+Ficha web de la convocatoria/i.test(row));
  if(start<0||end<0)throw new Error('Cárcarko gai-zerrenda ez da aurkitu');
  const topics=paragraphs.slice(start+1,end).filter(row=>/^\d{1,2}[.\-–]/.test(row));
  if(topics.length!==18||!topics[0].startsWith('1.–El padrón municipal')
    ||!topics[17].startsWith('18.–Orden Foral 50/2016'))
    throw new Error('Cárcarko 18 gaiak aldatu dira');
  const call=parseBonLocalArticle(article,item,now);
  if(!call)throw new Error('Cárcarko 2022ko deialdia ez da publikoa');
  call.id=stableId(SOURCE,CARCAR_BASES);call.sourceId=SOURCE;
  call.title='Oficial administrativo/a · estabilización 2022';
  call.organization='Ayuntamiento de Cárcar';call.location='Cárcar';
  call.group='C';call.places=1;call.status='Cerrada';call.deadline=null;
  call.educationText=education;call.acceptedQualifications=['bachiller','fp-superior'];
  call.requirements=[education];call.languageStatus='known';
  call.topics=topics;call.syllabusUrl=CARCAR_BASES;
  call.description='Una plaza funcionarial de oficial administrativo, nivel C, por concurso-oposición de estabilización en turno libre. El BON publicó las bases el 14/11/2022 y fijó 15 días naturales de solicitudes. El proceso está cerrado; este origen sólo cubre esta convocatoria histórica.';
  call.sourceHash=hash(JSON.stringify({legalText,tableText}));
  return callSchema.parse(call);
}

export async function scrapeCarcarAdmin2022(client:OfficialClient,now:string):Promise<Call[]>{
  const summary=await client.text(bulletin.url);
  const article=await client.text(CARCAR_BASES);
  return [parseCarcarAdmin2022(summary,article,now)];
}
