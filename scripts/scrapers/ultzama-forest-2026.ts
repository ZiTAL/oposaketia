import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='ultzama-forest-2026';
export const BON='https://bon.navarra.es/es/anuncio/-/texto/2026/159/27';

export function parseUltzamaForest2026(html:string,now:string):Call{
  const $=load(html);
  const paragraphs=$('p[class^="foral-"]').toArray().map(node=>clean($(node).text())).filter(Boolean);
  const text=paragraphs.join(' ');
  const start=paragraphs.indexOf('ANEXO I.–TEMARIO');
  const topics:string[]=[];
  for(const paragraph of paragraphs.slice(start+1)){
    if(/^ANEXO II/.test(paragraph))break;
    const match=paragraph.match(/^Tema (\d+)\.\s*[–-]\s*(.+)$/);
    if(match){if(Number(match[1])!==topics.length+1)throw new Error('Ultzama syllabus order changed');topics.push(match[2]);}
    else if(topics.length)topics[topics.length-1]+=' '+paragraph;
  }
  if(clean($('p.a-denominacion').first().text())!=='ULTZAMA'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 159 - 13 de agosto de 2026')
    ||!clean($('p.a-titulo').first().text()).includes('una plaza de guarda forestal y servicios múltiples')
    ||!text.includes('Ayuntamiento de Ultzama')
    ||!text.includes('trabajador fijo encuadrado en el nivel o grado D')
    ||!text.includes('nivel B2 (oral) y B1 (escrito)')
    ||!text.includes('título de Bachillerato, Formación Profesional de segundo grado o equivalente')
    ||!text.includes('ocho años de antigüedad reconocida')
    ||!text.includes('veinte días naturales a partir del siguiente al de la publicación')
    ||start<0||topics.length!==22
    ||!topics[0].startsWith('Prevención de riesgos laborales')
    ||!topics[21].startsWith('Ley 40/2015'))throw new Error('Ultzama BON call or bases require review');
  const call=baseCall(SOURCE,BON,now,'Navarra');
  call.id=stableId(SOURCE,'2026-159-27');
  call.title='Guarda forestal y servicios múltiples · promoción interna restringida';
  call.organization='Ayuntamiento de Ultzama';call.location='Ultzama';call.province='Navarra';
  call.category='Servicios';call.group='C';call.places=1;
  call.educationText='Bachillerato, Formación Profesional de segundo grado o equivalente; las bases permiten suplir la titulación con ocho años de antigüedad reconocida en las Administraciones Públicas.';
  call.requirements=['Personal fijo del Ayuntamiento de Ultzama de nivel D asignado a guarda forestal o servicios múltiples.','Euskera B2 oral y B1 escrito.',call.educationText];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de promoción interna restringida para una plaza laboral. El BON 159/2026 publica las bases y 22 temas; fija veinte días naturales desde el día siguiente a su publicación. Proceso histórico cerrado.';
  call.topics=topics;call.syllabusUrl=BON;call.sourceHash=hash(html);
  call.documents=[{title:'BON 2026/159/27 · bases y 22 temas',url:BON,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}
export async function scrapeUltzamaForest2026(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseUltzamaForest2026(await client.text(BON),now)];
}
