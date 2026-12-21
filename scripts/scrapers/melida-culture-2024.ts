import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseBonLocalArticle,parseBonLocalSummary} from './bon-local';
import {clean,stableId} from './shared';

const SOURCE='melida-culture-2024';
const bulletin={url:'https://bon.navarra.es/es/boletin/-/sumario/2024/22',year:2024,number:22,publishedAt:'2024-01-30'};
export const MELIDA_BASES='https://bon.navarra.es/es/anuncio/-/texto/2024/22/13';
const title='Convocatoria para la provisión temporal, mediante concurso-oposición, de una plaza de gestor cultural, con funciones de coordinación deportiva';
const education='Diplomatura o Grado Universitario, Ingeniería Técnica, Arquitectura Técnica o equivalente.';

export function parseMelidaCulture2024(summary:string,article:string,now:string):Call{
  const item=parseBonLocalSummary(summary,bulletin).find(row=>row.url===MELIDA_BASES&&row.issuer==='MÉLIDA'&&row.title===title);
  if(!item)throw new Error('Mélidako 2024ko BON deialdiaren identitatea aldatu da');
  const $=load(article),paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get();
  const legalText=paragraphs.join('\n');
  if(!legalText.includes('El Pleno del Ayuntamiento de Mélida')
    ||!legalText.includes('provisión temporal, mediante concurso-oposición, de la plaza de gestor cultural (nivel B) del Ayuntamiento de Mélida con jornada parcial del 57,4%')
    ||!legalText.includes('2.3. Estar en posesión, o en condiciones de obtenerlo')
    ||!legalText.includes('un título de Diplomatura o Grado Universitario, Ingeniería Técnica, Arquitectura Técnica o equivalente')
    ||!legalText.includes('vigésimo día natural a partir del siguiente al de la publicación')
    ||!legalText.includes('ANEXO II.–TEMARIO'))throw new Error('Mélidako 2024ko oinarriak aldatu dira');
  const call=parseBonLocalArticle(article,item,now);
  if(!call||call.topics.length!==13
    ||!call.topics[0].startsWith('Tema 1.–Diseño y difusión de proyectos culturales')
    ||!call.topics[7].startsWith('Tema 11.–La red de teatros de Navarra')
    ||!call.topics[12].startsWith('Tema 16.–Ley Foral 1/2019'))
    throw new Error('Mélidako argitaratutako gai-zerrenda aldatu da');
  call.id=stableId(SOURCE,MELIDA_BASES);call.sourceId=SOURCE;
  call.organization='Ayuntamiento de Mélida';call.location='Mélida';
  call.group='B';call.places=1;call.status='Cerrada';call.deadline=null;
  call.educationText=education;call.acceptedQualifications=['grado'];call.requirements=[education];
  call.description='Gestor/a cultural municipal con funciones de coordinación deportiva, nivel B, contrato temporal y jornada parcial del 57,4%, mediante concurso-oposición. Las bases se publicaron en el BON el 30/01/2024; el plazo original de veinte días naturales está cerrado. El anexo II visible enumera los temas 1–7 y 11–16, sin los números 8–10; sólo se transcriben los temas publicados. Esta fuente cubre únicamente este proceso histórico, no vacantes actuales.';
  call.sourceHash=hash(legalText);
  return callSchema.parse(call);
}

export async function scrapeMelidaCulture2024(client:OfficialClient,now:string):Promise<Call[]>{
  const summary=await client.text(bulletin.url);
  const article=await client.text(MELIDA_BASES);
  return [parseMelidaCulture2024(summary,article,now)];
}
