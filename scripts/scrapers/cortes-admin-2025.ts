import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,stableId} from './shared';

const SOURCE='cortes-admin-2025';
export const CORTES_BASES='https://bon.navarra.es/es/anuncio/-/texto/2025/90/32';

export function parseCortesAdmin2025(html:string,now:string):Call{
  const $=load(html);
  const paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get();
  const text=paragraphs.join('\n');
  const annex=paragraphs.findIndex(row=>row==='ANEXO II.–TEMARIO');
  const topics:string[]=[];
  for(const row of paragraphs.slice(annex+1)){
    if(row==='Notas:')break;
    const match=row.match(/^(\d{1,2})\.[–-](.+)$/);
    if(match){
      if(Number(match[1])!==topics.length+1)throw new Error('Cortes 2025 syllabus order changed');
      topics.push(`${match[1]}. ${clean(match[2])}`);
    }else if(topics.length)topics[topics.length-1]+=` ${row}`;
  }
  if(clean($('p.a-denominacion').text())!=='CORTES'
    ||!clean($('p.a-ambito').text()).startsWith('2. Administración Local de Navarra')
    ||!clean($('p.a-seccion').text()).startsWith('2.1. Oposiciones y concursos')
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 90 - 8 de mayo de 2025')
    ||!clean($('p.a-titulo').text()).includes('una plaza de oficial administrativo')
    ||!text.includes('Ayuntamiento de Cortes con el número siete')
    ||!text.includes('retribuciones correspondientes al nivel C')
    ||!text.includes('título de Bachillerato, Formación Profesional de Segundo Grado o equivalente')
    ||!text.includes('plazo de treinta días naturales, contados a partir del siguiente al de publicación')
    ||annex<0||topics.length!==20
    ||!topics[0].includes('El Padrón Municipal de habitantes')
    ||!topics[19].includes('aprovechamientos comunales'))
    throw new Error('Cortes 2025 official call or bases changed');

  const call=baseCall(SOURCE,CORTES_BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2025-90-32');
  call.title='Oficial administrativo/a · concurso-oposición';
  call.organization='Ayuntamiento de Cortes';call.location='Cortes';call.province='Navarra';
  call.category='Administración';call.group='C';call.places=1;
  call.educationText='Bachillerato, Formación Profesional de Segundo Grado o equivalente.';
  call.acceptedQualifications=educationIds(call.educationText);
  call.requirements=[call.educationText];
  call.deadline=null;call.status='Cerrada';
  call.description='Convocatoria histórica de una plaza funcionarial de oficial administrativo por concurso-oposición y listas de contratación temporal. Las bases dan treinta días naturales desde el día siguiente a su publicación en el BON; el plazo ya está cerrado y no se calcula su fecha final. Cobertura de este proceso únicamente.';
  call.topics=topics;call.syllabusUrl=CORTES_BASES;call.sourceHash=hash(html);
  call.documents=[{title:'BON 2025/90/32 · convocatoria, bases y 20 temas',url:CORTES_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeCortesAdmin2025(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseCortesAdmin2025(await client.text(CORTES_BASES),now)];
}
