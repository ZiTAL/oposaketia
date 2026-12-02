import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='romanzado-admin-2022';
export const BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/247/45';
const education='Título de Graduado Escolar, Formación Profesional de primer grado o equivalente';

export function parseRomanzadoAdmin2022(html:string,now:string):Call{
  const $=load(html);
  const rows=$('tr').toArray().map(row=>$(row).find('th,td').toArray().map(cell=>clean($(cell).text())));
  const posts=rows.filter(row=>row[1]==='Auxiliar Administrativo');
  const text=clean($('p[class^="foral-"]').text());
  if(clean($('p.a-denominacion').first().text())!=='ROMANZADO / ERROMANTZATUA'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 247 - 12 de diciembre de 2022')
    ||!clean($('body').text()).includes('Resolución número 43/2022, de 25 de noviembre')
    ||!rows.some(row=>row.join('|')==='ENTIDAD LOCAL CONVOCANTE|AYUNTAMIENTO DE ROMANZADO')
    ||posts.length!==1
    ||posts[0].join('|')!==['1','Auxiliar Administrativo','D','Laboral fijo','50%','Ayuntamiento de Romanzado',education].join('|')
    ||!text.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||!text.includes('concurso de méritos'))
    throw new Error('Romanzadoko 2022ko deialdia edo oinarriak aldatu dira');

  const call=baseCall(SOURCE,BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2022-247-45');
  call.title='Auxiliar administrativo/a';
  call.organization='Ayuntamiento de Romanzado';call.location='Romanzado';call.province='Navarra';
  call.category='Administración';call.group='D';call.places=1;
  call.educationText=education+'.';call.acceptedQualifications=['eso'];
  call.requirements=[education+'.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso de méritos de estabilización de una plaza laboral fija al 50% de jornada. Las bases del BON 247/2022 establecen 15 días naturales desde el día siguiente a su publicación para solicitarla; no se calcula un último día absoluto. Los anexos II y III son formularios, no un temario. Proceso histórico cerrado.';
  call.sourceHash=hash(html);
  call.documents=[{title:'BON 2022/247/45 · convocatoria, bases y anexo I',url:BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeRomanzadoAdmin2022(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseRomanzadoAdmin2022(await client.text(BASES),now)];
}
