import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,stableId} from './shared';

const SOURCE='burlada-treasury-2025';
export const BURLADA_BASES='https://bon.navarra.es/es/anuncio/-/texto/2025/246/9';
const EDUCATION='Licenciatura en Derecho; Licenciatura en Administración y Dirección de Empresas; Licenciatura en Economía; Licenciatura en Ciencias Actuariales y Financieras; o Licenciatura en Ciencias Económicas y Empresariales.';

export function parseBurladaTreasury2025(html:string,now:string):Call{
  const $=load(html),text=clean($('body').text());
  const paragraphs=$('p').toArray().map(element=>clean($(element).text()));
  const start=paragraphs.indexOf('ANEXO II.–TEMARIO');
  const end=paragraphs.findIndex((value,index)=>index>start&&value.startsWith('ANEXO III'));
  const topics=(start>=0&&end>start?paragraphs.slice(start+1,end):[])
    .map(value=>value.match(/^(\d{1,2})\.\s*–\s*(.+)$/))
    .filter((match):match is RegExpMatchArray=>match!==null)
    .map(match=>({number:Number(match[1]),text:clean(match[2])}));
  if(clean($('p.a-denominacion').first().text())!=='BURLADA'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 246 - 11 de diciembre de 2025')
    ||!text.includes('una plaza de técnico/a de administración pública-rama económica-tesorería del Ayuntamiento de Burlada')
    ||!text.includes('plaza número 3.9, de plantilla orgánica')
    ||!text.includes('nivel A')
    ||!text.includes('concurso-oposición')
    ||!text.includes('Licenciatura en Derecho. Licenciatura en Administración y Dirección de Empresas. Licenciatura en Economía. Licenciatura en Ciencias Actuariales y Financieras o Licenciatura en Ciencias Económicas y Empresariales.')
    ||!text.includes('20 días naturales, contados a partir del siguiente al de la publicación de esta convocatoria en el Boletín Oficial de Navarra')
    ||topics.length!==42||topics.some((topic,index)=>topic.number!==index+1)
    ||!topics[0].text.includes('Ley Foral 2/1995')
    ||!topics[41].text.includes('Ley Foral 17/2019'))
    throw new Error('Burladako 2025eko diruzaintza-deialdia edo oinarriak aldatu dira');

  const call=baseCall(SOURCE,BURLADA_BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2025-246-9-treasury');
  call.title='Técnico/a de administración pública, rama económica-tesorería · concurso-oposición 2025';
  call.organization='Ayuntamiento de Burlada';call.location='Burlada';call.province='Navarra';
  call.category='Administración';call.group='A';call.places=1;
  call.educationText=EDUCATION;call.acceptedQualifications=educationIds(EDUCATION);
  call.requirements=[EDUCATION];call.language=null;call.languageStatus='unknown';
  call.deadline=null;call.status='Cerrada';
  call.description='Plaza funcionarial 3.9 del Área de Servicios Económicos. Las bases del BON 246/2025 fijan 20 días naturales desde el día siguiente a su publicación para presentar solicitudes; el plazo histórico está cerrado y no se calcula el último día absoluto.';
  call.topics=topics.map(topic=>topic.text);call.syllabusUrl=BURLADA_BASES;
  call.sourceHash=hash(html);
  call.documents=[{title:'BON 2025/246/9 · convocatoria, bases y temario',url:BURLADA_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeBurladaTreasury2025(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseBurladaTreasury2025(await client.text(BURLADA_BASES),now)];
}
