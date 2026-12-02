import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='urraul-alto-stabilization-2022';
export const BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/247/61';
const education='Graduado escolar, formación profesional primer grado o equivalentes';

export function parseUrraulAltoStabilization2022(html:string,now:string):Call{
  const $=load(html);
  const text=clean($('body').text());
  const rows=$('tr').toArray().map(row=>$(row).find('th,td').toArray().map(cell=>clean($(cell).text())));
  const posts=rows.filter(row=>row[1]==='AUXILIAR ADMINISTRATIVO');
  if(clean($('p.a-denominacion').first().text())!=='URRAÚL ALTO'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 247 - 12 de diciembre de 2022')
    ||!text.includes('ENTIDAD LOCAL CONVOCANTEAYUNTAMIENTO DE URRAÚL ALTO')
    ||!text.includes('La plaza ofertada se cubrirá por el turno libre')
    ||!text.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||!text.includes('a través del procedimiento de concurso de méritos')
    ||posts.length!==1
    ||posts[0].join('|')!==['','AUXILIAR ADMINISTRATIVO','D','LABORAL FIJO','50%','OFICINA MUNICIPAL',education,'NO','Inglés, francés, alemán y euskera'].join('|'))
    throw new Error('Urraúl Altoko 2022ko deialdia edo oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2022-247-61-auxiliar-administrativo');
  call.title='Auxiliar administrativo/a · estabilización 2022';
  call.organization='Ayuntamiento de Urraúl Alto';call.location='Urraúl Alto';call.province='Navarra';
  call.category='Administración';call.group='D';call.places=1;
  call.educationText=education+'.';call.acceptedQualifications=['eso','fp-medio'];
  call.language=null;call.languageStatus='known';
  call.requirements=[education+'.','No se exige idioma preceptivo; inglés, francés, alemán y euskera figuran como méritos.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Una plaza laboral fija al 50 % de jornada, turno libre, por concurso de méritos de estabilización. El BON 247/2022 fijó 15 días naturales desde el día siguiente a su publicación para presentar solicitudes; el plazo histórico está cerrado y no se calcula su fecha final. No se publica temario de examen para este concurso.';
  call.sourceHash=hash(html);
  call.documents=[{title:'BON 2022/247/61 · convocatoria y bases',url:BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeUrraulAltoStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseUrraulAltoStabilization2022(await client.text(BASES),now)];
}
