import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='lapoblacion-services-2022';
export const LAPOBLACION_BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/253/44';
export const LAPOBLACION_APPOINTMENT='https://bon.navarra.es/es/anuncio/-/texto/2024/252/50';
const EDUCATION='Graduado escolar, Formación Profesional de primer grado o equivalente';

export function parseLapoblacionServices2022(basesHtml:string,appointmentHtml:string,now:string):Call{
  const bases=load(basesHtml),appointment=load(appointmentHtml);
  const legal=clean(bases('body').text()),final=clean(appointment('body').text());
  const rows=bases('tr').toArray().map(row=>bases(row).find('th,td').toArray().map(cell=>clean(bases(cell).text())));
  const posts=rows.filter(row=>row[0]==='Empleado municipal de servicios múltiples');
  if(clean(bases('p.a-denominacion').first().text())!=='LAPOBLACIÓN'
    ||!clean(bases('h2').first().text()).includes('BOLETÍN Nº 253 - 19 de diciembre de 2022')
    ||!legal.includes('ENTIDAD LOCAL CONVOCANTE')
    ||!legal.includes('AYUNTAMIENTO DE LAPOBLACIÓN-MEANO')
    ||!legal.includes('a través del procedimiento de concurso de méritos')
    ||!legal.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||!legal.includes('Nacionalidad española requerida')
    ||posts.length!==1
    ||posts[0].map(value=>value.replace(/\s*\(/g,'(')).join('|')!==['Empleado municipal de servicios múltiples','D','Laboral','A tiempo parcial(18 horas)','Brigada municipal',EDUCATION].join('|')
    ||clean(appointment('p.a-denominacion').first().text())!=='LAPOBLACIÓN'
    ||!clean(appointment('h2').first().text()).includes('BOLETÍN Nº 252 - 13 de diciembre de 2024')
    ||!final.includes('De conformidad con lo dispuesto en la base número 11 de la convocatoria publicada en el Boletín Oficial de Navarra extraordinario número 253, de 19 de diciembre de 2022')
    ||!final.includes('Jornada a tiempo parcial (18 horas semanales)'))
    throw new Error('Lapoblación-Meano 2022ko oinarriak edo izendapena aldatu dira');

  const call=baseCall(SOURCE,LAPOBLACION_BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2022-253-44-services');
  call.title='Empleado/a municipal de servicios múltiples · estabilización 2022';
  call.organization='Ayuntamiento de Lapoblación-Meano';call.location='Lapoblación';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText=EDUCATION+'.';call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[EDUCATION+'.','Nacionalidad española.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Plaza de brigada municipal a tiempo parcial (18 horas semanales). Las bases del BON 253/2022 establecen concurso de méritos y 15 días naturales para solicitudes desde el día siguiente a su publicación; no se calcula el último día absoluto. El BON 252/2024 publica el nombramiento, pero lo llama concurso-oposición y las bases describen régimen laboral mientras un anuncio intermedio habla de funcionario: se conserva la modalidad y el régimen de las bases, sin resolver esa contradicción. No hay examen ni temario en las bases verificadas.';
  call.sourceHash=hash(basesHtml+appointmentHtml);
  call.documents=[{title:'BON 2022/253/44 · convocatoria y bases',url:LAPOBLACION_BASES,kind:'bases',checkedAt:now,sha256:hash(basesHtml)}];
  return callSchema.parse(call);
}

export async function scrapeLapoblacionServices2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await client.text(LAPOBLACION_BASES),appointment=await client.text(LAPOBLACION_APPOINTMENT);
  return [parseLapoblacionServices2022(bases,appointment,now)];
}
