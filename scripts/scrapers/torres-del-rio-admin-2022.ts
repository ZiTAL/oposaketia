import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='torres-del-rio-admin-2022';
export const BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/247/53';
const post=['AUXILIAR ADMINISTRATIVO','D','LABORAL FIJO','COMPLETA',
  'AYUNTAMIENTO DE TORRES DEL RÍO, ARMAÑANZAS Y LAZAGURRÍA',
  'TÍTULO DE GRADUADO ESCOLAR, FORMACIÓN PROFESIONAL DE PRIMER GRADO O EQUIVALENTE.',
  'NINGUNO','NINGUNO','CARNET DE CONDUCIR TIPO B'];

export function parseTorresDelRioAdmin2022(html:string,now:string):Call{
  const $=load(html);
  const rows=$('tr').toArray().map(row=>$(row).find('th,td').toArray().map(cell=>clean($(cell).text())));
  const text=clean($('body').text());
  const heading=$('p').filter((_,element)=>clean($(element).text())==='5.–Temario.').first();
  const topics:string[]=[];
  for(let element=heading.next();element.length;element=element.next()){
    const value=clean(element.text());
    if(value.startsWith('6.–'))break;
    const match=value.match(/^(\d+)\.\s+(.+)$/);
    if(match)topics.push(match[2]);
  }
  if(clean($('p.a-denominacion').first().text())!=='TORRES DEL RÍO'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 247 - 12 de diciembre de 2022')
    ||!text.includes('Resolución de alcaldía 45/2022, de 28 de noviembre de 2022')
    ||!rows.some(row=>row.join('|')==='ENTIDAD LOCAL CONVOCANTE|AYUNTAMIENTO DE TORRES DEL RÍO')
    ||rows.filter(row=>row[0]==='AUXILIAR ADMINISTRATIVO').length!==1
    ||!rows.some(row=>row.join('|')===post.join('|'))
    ||!text.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||!text.includes('concurso-oposición')
    ||topics.length!==15
    ||!topics[0].startsWith('El padrón municipal de habitantes')
    ||!topics[14].startsWith('Los municipios de Torres del Río, Armañanzas y Lazagurría'))
    throw new Error('Torres del Ríoko 2022ko BON deialdia edo oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2022-247-53');
  call.title='Auxiliar administrativo/a';
  call.organization='Ayuntamiento de Torres del Río';
  call.location='Torres del Río, Armañanzas y Lazagurría';call.province='Navarra';
  call.category='Administración';call.group='D';call.places=1;
  call.educationText=post[5];call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[post[5],'Permiso de conducir B.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de estabilización de una plaza laboral fija a jornada completa, con destino en Torres del Río, Armañanzas y Lazagurría. El BON 247/2022 fija 15 días naturales desde el día siguiente a su publicación para presentar solicitudes; no se calcula un último día absoluto. Proceso histórico cerrado; esta convocatoria no acredita la cobertura completa del empleo municipal.';
  call.topics=topics;call.syllabusUrl=BASES;call.sourceHash=hash(html);
  call.documents=[{title:'BON 2022/247/53 · convocatoria, bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeTorresDelRioAdmin2022(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseTorresDelRioAdmin2022(await client.text(BASES),now)];
}
