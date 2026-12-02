import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='urdazubi-stabilization-2022';
export const BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/247/58';
const education='Título de graduado escolar, o formación profesional de primer grado o equivalente';

export function parseUrdazubiStabilization2022(html:string,now:string):Call{
  const $=load(html);
  const text=clean($('p[class^="foral-"]').text());
  const rows=$('tr').toArray().map(row=>$(row).find('th,td').toArray().map(cell=>clean($(cell).text())));
  const post=rows.filter(row=>row[1]==='Coordinador mantenimiento urbano');
  const paragraphs=$('p[class^="foral-"]').toArray().map(p=>clean($(p).text()));
  const start=paragraphs.findIndex(p=>p==='6.–Temario.');
  const end=paragraphs.findIndex((p,i)=>i>start&&p.startsWith('7.–Ficha web de la convocatoria'));
  const topics=start<0||end<0?[]:paragraphs.slice(start+1,end).filter(p=>/^\d{1,2}\.–/.test(p));
  if(clean($('p.a-denominacion').first().text())!=='URDAZUBI / URDAX'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 247 - 12 de diciembre de 2022')
    ||!text.includes('Resolución 57/2022 de 29 de noviembre de 2022')
    ||!text.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||!text.includes('concurso-oposición')
    ||post.length!==1
    ||post[0].join('|')!==['2','Coordinador mantenimiento urbano','D','Laboral fijo','Completa','Ayuntamiento de Urdazubi / Urdax',education,'Euskera A2 hablado y escrito','Carnet de conducir B'].join('|')
    ||!rows.some(row=>row.join('|')==='Coordinador mantenimiento urbano|1|0|0')
    ||topics.length!==10
    ||!topics[0].startsWith('1.–Municipio de Urdazubi/Urdax:')
    ||!topics[9].startsWith('10.–Conocimiento, manejo y mantenimiento'))
    throw new Error('Urdazubiko 2022ko deialdia edo oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2022-247-58-coordinador-mantenimiento-urbano');
  call.title='Coordinador/a de mantenimiento urbano · estabilización 2022';
  call.organization='Ayuntamiento de Urdazubi / Urdax';call.location='Urdazubi / Urdax';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText=education+'.';call.acceptedQualifications=['eso','fp-medio'];
  call.language={name:'euskera',level:'A2'};call.languageStatus='known';
  call.requirements=[education+'.','Euskera A2 hablado y escrito.','Permiso de conducir B.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Una plaza laboral fija a jornada completa, turno libre, por concurso-oposición de estabilización. El BON 247/2022 fijó 15 días naturales desde el día siguiente a su publicación para presentar solicitudes; el plazo histórico está cerrado y no se calcula su fecha final. La web municipal indicada en las bases no pudo consultarse en esta revisión.';
  call.topics=topics;call.syllabusUrl=BASES;call.sourceHash=hash(html);
  call.documents=[{title:'BON 2022/247/58 · convocatoria, bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeUrdazubiStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseUrdazubiStabilization2022(await client.text(BASES),now)];
}
