import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='genevilla-cleaning-2022';
export const BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/253/38';
export const OUTCOME='https://bon.navarra.es/es/anuncio/-/texto/2024/252/46';
const education='Certificado de Escolaridad o equivalente.';

export function parseGenevillaCleaning2022(basesHtml:string,outcomeHtml:string,now:string):Call{
  const $=load(basesHtml), outcome=load(outcomeHtml);
  const text=clean($('body').text()), outcomeText=clean(outcome('body').text());
  const rows=$('tr').toArray().map(row=>$(row).find('th,td').toArray().map(cell=>clean($(cell).text())));
  const paragraphs=$('p[class^="foral-"]').toArray().map(node=>clean($(node).text()));
  const start=paragraphs.indexOf('Personal de limpieza:');
  const topics=paragraphs.slice(start+1,start+8).map((value,index)=>{
    const match=value.match(new RegExp(`^${index+1}\\. (.+)$`));
    if(!match)throw new Error('Genevillako gai-zerrenda aldatu da');
    return match[1];
  });
  if(clean($('p.a-denominacion').first().text())!=='GENEVILLA'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 253 - 19 de diciembre de 2022')
    ||!text.includes('ENTIDAD LOCAL CONVOCANTE: AYUNTAMIENTO DE GENEVILLA')
    ||!rows.some(row=>row.join('|')==='Personal de limpieza.|E|Laboral|A tiempo parcial(7 horas semanales)|Edificios municipales|Certificado de Escolaridad o equivalente.')
    ||!text.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||!text.includes('a través del procedimiento de concurso-oposición')
    ||topics.length!==7 ||!topics[0].startsWith('Conceptos generales de limpieza')
    ||topics[6]!=='Productos químicos.'
    ||clean(outcome('p.a-denominacion').first().text())!=='GENEVILLA'
    ||!clean(outcome('h2').first().text()).includes('BOLETÍN Nº 252 - 13 de diciembre de 2024')
    ||!outcomeText.includes('Declarar desierta la convocatoria para la provisión, mediante concurso-oposición, de una plaza de personal de limpieza a tiempo parcial (7 horas semanales)'))
    throw new Error('Genevillako 2022ko BON deialdia edo 2024ko ebazpena berrikusi behar da');

  const call=baseCall(SOURCE,BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2022-253-38');
  call.title='Personal de limpieza · estabilización 2022';
  call.organization='Ayuntamiento de Genevilla';call.location='Genevilla';call.province='Navarra';
  call.category='Servicios';call.group='E';call.places=1;
  call.educationText=education;call.requirements=[education];
  call.deadline=null;call.status='Cerrada';
  call.description='Una plaza laboral de limpieza a tiempo parcial (7 horas semanales) por concurso-oposición de estabilización. El BON fija 15 días naturales desde el día siguiente a su publicación para presentar solicitudes; no se calcula el último día absoluto. El BON 252/2024 declara desierta la convocatoria. Esta fuente sólo cubre este proceso histórico.';
  call.topics=topics;call.syllabusUrl=BASES;
  call.sourceHash=hash(basesHtml+outcomeHtml);
  call.documents=[
    {title:'BON 2022/253/38 · convocatoria, bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:hash(basesHtml)},
    {title:'BON 2024/252/46 · declaración de convocatoria desierta',url:OUTCOME,kind:'calendario',checkedAt:now,sha256:hash(outcomeHtml)},
  ];
  return callSchema.parse(call);
}

export async function scrapeGenevillaCleaning2022(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseGenevillaCleaning2022(await client.text(BASES),await client.text(OUTCOME),now)];
}
