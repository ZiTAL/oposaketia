import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseBonLocalArticle,parseBonLocalSummary} from './bon-local';
import {clean,stableId} from './shared';

const SOURCE='doneztebe-educator-2026';
const bulletin={url:'https://bon.navarra.es/es/inicio/-/sumario/2026/52',year:2026,number:52,publishedAt:'2026-03-12'};
export const DONEZTEBE_BASES='https://bon.navarra.es/es/anuncio/-/texto/2026/52/22';
const title='Concurso-oposición de una vacante del puesto de trabajo de educador/a infantil';

export function parseDoneztebeEducator2026(summary:string,article:string,now:string):Call{
  const item=parseBonLocalSummary(summary,bulletin).find(row=>row.url===DONEZTEBE_BASES&&row.issuer==='DONEZTEBE / SANTESTEBAN'&&row.title===title);
  if(!item)throw new Error('Doneztebe BON summary changed');
  const $=load(article),paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get(),legalText=paragraphs.join('\n');
  const education=paragraphs.find(p=>p.startsWith('c) Hallarse en posesión del título universitario de grado que habilite para el ejercicio de la profesión de maestro de Educación Infantil'));
  if(!education||!education.includes('técnico superior en Educación Infantil')
    ||!legalText.includes('una plaza del puesto de trabajo de educador/a infantil (nivel C)')
    ||!legalText.includes('a media jornada, con carácter laboral fijo')
    ||!legalText.includes('f) Acreditar el conocimiento de euskera C1')
    ||!legalText.includes('20 días naturales contados a partir del día siguiente')
    ||!legalText.includes('ANEXO II.–TEMARIO'))throw new Error('Doneztebe 2026 bases changed');
  const topics=paragraphs.filter(p=>/^Tema \d+[.–-]/.test(p));
  if(topics.length!==43||!topics[0].startsWith('Tema 1.–La Administración Municipal.')
    ||!topics[5].startsWith('Tema 1.–La Educación Infantil en la Ley Orgánica 2/2006')
    ||!topics[42].startsWith('Tema 38.–La escuela infantil 0-3 inclusiva'))throw new Error('Doneztebe 2026 syllabus changed');
  const base=parseBonLocalArticle(article,item,now);
  if(!base)throw new Error('Doneztebe BON call could not be verified');
  const call:Call={...base,id:stableId(SOURCE,DONEZTEBE_BASES),sourceId:SOURCE,title:'Educador/a infantil · Escuela Infantil Municipal Askin',organization:'Ayuntamiento de Doneztebe / Santesteban',location:'Doneztebe / Santesteban',group:'C',places:1,status:'Cerrada',deadline:null,educationText:education,language:{name:'euskera',level:'C1'},languageStatus:'known',requirements:[education,'Euskera C1 preceptivo.'],topics,syllabusUrl:DONEZTEBE_BASES,description:'Una plaza laboral fija, a media jornada, por concurso-oposición. El BON del 12/03/2026 abrió un plazo de 20 días naturales; el proceso histórico está cerrado. Esta fuente cubre sólo esta convocatoria, no otros procesos ni vacantes actuales.',sourceHash:hash(legalText)};
  return callSchema.parse(call);
}

export async function scrapeDoneztebeEducator2026(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseDoneztebeEducator2026(await client.text(bulletin.url),await client.text(DONEZTEBE_BASES),now)];
}
