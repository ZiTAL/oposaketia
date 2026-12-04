import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='sorlada-shared-admin-2025';
export const BASES='https://bon.navarra.es/es/anuncio/-/texto/2025/26/35';
const EDUCATION='Graduado Escolar o Formación Profesional de Primer Grado o título declarado oficialmente equivalente';

export function parseSorladaSharedAdmin2025(html:string,now:string):Call{
  const $=load(html);
  const text=clean($('body').text());
  const topics=$('p').toArray().map(element=>clean($(element).text()))
    .map(value=>value.match(/^Tema (\d+)\.\s*[–-]\s*(.+)$/))
    .filter((match):match is RegExpMatchArray=>match!==null);
  if(clean($('p.a-denominacion').first().text())!=='LANA'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 26 - 7 de febrero de 2025')
    ||!text.includes('auxiliar administrativo compartido con los Ayuntamientos de Piedramillera, Mues y Sorlada')
    ||!text.includes('funcionario en nómina y plantilla del Ayuntamiento del Valle de Lana')
    ||!text.includes(EDUCATION)
    ||!text.includes('plazo de 30 días naturales, contados a partir del día siguiente')
    ||!text.includes('ANEXO II.–TEMARIO')
    ||topics.length!==14
    ||topics.some((match,index)=>Number(match[1])!==index+1)
    ||!topics[0][2].startsWith('Ley Foral 6/1990')
    ||!topics[13][2].startsWith('Hojas de cálculo'))
    throw new Error('Sorladarekin partekatutako 2025eko BON deialdia edo oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2025-26-35');
  call.title='Auxiliar administrativo/a · plaza compartida 2025';
  call.organization='Ayuntamiento del Valle de Lana, puesto compartido con Sorlada, Mues y Piedramillera';
  call.location='Valle de Lana, Sorlada, Mues y Piedramillera';call.province='Navarra';
  call.category='Administración';call.group='D';call.places=1;
  call.educationText=EDUCATION+'.';call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[call.educationText];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de una plaza funcionarial a jornada completa convocada por el Ayuntamiento del Valle de Lana y compartida con Sorlada, Mues y Piedramillera. El nombramiento queda en la nómina y plantilla de Lana. Las bases fijaron 30 días naturales desde el día siguiente a la publicación en el BON, con prórroga al primer día hábil si el último era inhábil; no se calcula una fecha absoluta. Proceso histórico; no acredita cobertura de las demás convocatorias de Sorlada.';
  call.topics=topics.map(match=>match[2]);call.syllabusUrl=BASES;
  call.sourceHash=hash(html);
  call.documents=[{title:'BON 2025/26/35 · convocatoria, bases y temario de la plaza compartida',url:BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeSorladaSharedAdmin2025(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseSorladaSharedAdmin2025(await client.text(BASES),now)];
}
