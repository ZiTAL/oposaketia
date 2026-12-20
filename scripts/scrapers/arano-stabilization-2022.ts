import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='arano-stabilization-2022';
export const ARANO_BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/247/9';
const education='Título de Graduado en ESO, Graduado Escolar, Formación Profesional de primer grado o equivalente';
const expectedRow=['','Auxiliar administrativo','D','Laboral','41%',education,'Euskera C1-EGA','',''];

export function parseAranoStabilization2022(html:string,now:string):Call[]{
  const $=load(html);
  const content=clean($('body').text());
  const rows=$('tr').toArray().map(row=>$(row).find('th,td').toArray().map(cell=>clean($(cell).text())));
  const posts=rows.filter(row=>row[1]==='Auxiliar administrativo');
  if(clean($('p.a-denominacion').first().text())!=='ARANO'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 247 - 12 de diciembre de 2022')
    ||!content.includes('ENTIDAD LOCAL CONVOCANTEAYUNTAMIENTO DE ARANO')
    ||!content.includes('concurso de méritos')
    ||!content.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||!content.includes('Nacionalidad española requerida (indicar el número de la/s plaza/s): una')
    ||!content.includes('No haber sido condenado/a por sentencia firme por algún delito contra la libertad e indemnidad sexual')
    ||posts.length!==1
    ||posts[0].join('|')!==expectedRow.join('|'))
    throw new Error('Aranoko 2022ko BON deialdia edo oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,ARANO_BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2022-247-9-auxiliar-administrativo');
  call.title='Auxiliar administrativo/a · estabilización 2022';
  call.organization='Ayuntamiento de Arano';call.location='Arano';call.province='Navarra';
  call.category='Administración';call.group='D';call.places=1;
  call.educationText=education+'.';call.acceptedQualifications=['eso','fp-medio'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Euskera C1-EGA preceptivo.','Nacionalidad española (anexo I).','No haber sido condenado/a por sentencia firme por delitos contra la libertad e indemnidad sexual o trata de seres humanos (anexo I).'];
  call.deadline=null;call.status='Cerrada';
  call.description='Plaza laboral de turno libre al 41 % de jornada mediante concurso de méritos de estabilización. El BON 247/2022 fija 15 días naturales desde el día siguiente a su publicación para presentar solicitudes; el plazo histórico está cerrado y no se calcula el último día absoluto. No hay temario de examen.';
  call.sourceHash=hash(html);
  call.documents=[{title:'BON 2022/247/9 · convocatoria, bases y anexo I',url:ARANO_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return [callSchema.parse(call)];
}

export async function scrapeAranoStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  return parseAranoStabilization2022(await client.text(ARANO_BASES),now);
}
