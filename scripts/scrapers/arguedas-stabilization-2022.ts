import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='arguedas-stabilization-2022';
export const ARGUEDAS_BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/247/10';
const posts=[
  {row:['192.3','Oficial administrativo-Tesorería','C','Funcionario','Completa','Oficina Ayuntamiento','Título de Bachillerato, Formación Profesional de Segundo Grado o equivalente','Inglés FrancésAlemán'],title:'Oficial administrativo/a de Tesorería',qualifications:['bachiller','fp-superior'] as Call['acceptedQualifications']},
  {row:['192.5','Auxiliar administrativo','D','Funcionario','Completa','Oficina Ayuntamiento','Graduado escolar, Formación Profesional de primer grado o equivalente.','Inglés FrancésAlemán'],title:'Auxiliar administrativo/a',qualifications:['eso','fp-medio'] as Call['acceptedQualifications']},
];

export function parseArguedasStabilization2022(html:string,now:string):Call[]{
  const $=load(html);
  const text=clean($('body').text());
  const rows=$('tr').toArray().map(row=>$(row).find('th,td').toArray().map(cell=>clean($(cell).text())));
  const postRows=rows.filter(row=>/^192\.[35]$/.test(row[0]??''));
  if(clean($('p.a-denominacion').first().text())!=='ARGUEDAS'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 247 - 12 de diciembre de 2022')
    ||!rows.some(row=>row.join('|')==='ENTIDAD LOCAL CONVOCANTE|AYUNTAMIENTO DE ARGUEDAS')
    ||!text.includes('Resolución RE 22-212, de 30 de noviembre de 2022')
    ||!text.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||!text.includes('concurso de méritos')
    ||postRows.length!==posts.length
    ||posts.some((post,index)=>postRows[index].join('|')!==post.row.join('|')))
    throw new Error('Arguedasko 2022ko BON deialdia edo oinarriak berrikusi behar dira');

  return posts.map(post=>{
    const call=baseCall(SOURCE,ARGUEDAS_BASES,now,'Navarra');
    call.id=stableId(SOURCE,`2022-247-10-${post.row[0]}`);
    call.title=post.title;call.organization='Ayuntamiento de Arguedas';call.location='Arguedas';call.province='Navarra';
    call.category='Administración';call.group=post.row[2];call.places=1;
    call.educationText=post.row[6];call.acceptedQualifications=post.qualifications;
    call.requirements=[post.row[6]];
    call.deadline=null;call.status='Cerrada';
    call.description=`Plaza funcionarial a jornada completa mediante concurso de méritos de estabilización. El BON 247/2022 fija 15 días naturales desde el día siguiente a su publicación para presentar solicitudes; el plazo histórico está cerrado y no se calcula el último día absoluto. Los idiomas del anexo I figuran como mérito, no como requisito. No hay temario de examen para este concurso.`;
    call.sourceHash=hash(html);
    call.documents=[{title:'BON 2022/247/10 · convocatoria, bases y anexo I',url:ARGUEDAS_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
    return callSchema.parse(call);
  });
}

export async function scrapeArguedasStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  return parseArguedasStabilization2022(await client.text(ARGUEDAS_BASES),now);
}
