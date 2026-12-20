import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='aguilar-de-codes-services-2022';
export const BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/253/0';
export const APPOINTMENT='https://bon.navarra.es/es/anuncio/-/texto/2024/252/37';
const post=['Empleado municipal de servicios múltiples','D','Laboral','A tiempo parcial(18 horas)','Brigada municipal','Graduado escolar, Formación Profesional de primer grado o equivalente.'];

export function parseAguilarDeCodesServices2022(basesHtml:string,appointmentHtml:string,now:string):Call{
  const $=load(basesHtml);
  const text=clean($('body').text());
  const rows=$('tr').toArray().map(row=>$(row).find('th,td').toArray().map(cell=>clean($(cell).text())));
  const appointment=load(appointmentHtml);
  const appointmentText=clean(appointment('body').text());
  if(clean($('p.a-denominacion').first().text())!=='AGUILAR DE CODÉS'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 253 - 19 de diciembre de 2022')
    ||!text.includes('Ayuntamiento de Aguilar de Codés, de fecha de 23 de septiembre de 2022')
    ||!text.includes('a través del procedimiento de concurso de méritos')
    ||!text.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||!text.includes('Nacionalidad española requerida')
    ||!text.includes('No haber sido condenado/a por sentencia firme por algún delito contra la libertad e indemnidad sexual, así como por trata de seres humanos')
    ||!rows.some(row=>row.join('|')==='ENTIDAD LOCAL CONVOCANTE:|AYUNTAMIENTO DE AGUILAR DE CODÉS.')
    ||rows.filter(row=>row[0]===post[0]).length!==1
    ||!rows.some(row=>row.join('|')===post.join('|'))
    ||clean(appointment('p.a-denominacion').first().text())!=='AGUILAR DE CODÉS'
    ||!appointmentText.includes('BOLETÍN Nº 252 - 13 de diciembre de 2024')
    ||!appointmentText.includes('se acuerda el nombramiento de la siguiente persona en el puesto indicado')
    ||!appointmentText.includes('empleado de servicios múltiples. Nivel D. Jornada a tiempo parcial (18 horas semanales)'))
    throw new Error('Aguilar de Codés: revisar convocatoria, bases o nombramiento oficiales');

  const call=baseCall(SOURCE,BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2022-253-0');
  call.title='Empleado/a municipal de servicios múltiples · estabilización 2022';
  call.organization='Ayuntamiento de Aguilar de Codés';
  call.location='Aguilar de Codés';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText=post[5];call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[post[5],'Nacionalidad española y ausencia de condena firme por delitos contra la libertad e indemnidad sexual o trata de seres humanos.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Una plaza laboral de brigada municipal a tiempo parcial (18 horas semanales), por concurso de méritos de estabilización. El BON 253/2022 fija 15 días naturales desde el día siguiente a su publicación para presentar solicitudes; no se calcula un último día absoluto. El BON 252/2024 publicó el nombramiento. Su título dice concurso-oposición, pero las bases originales establecen concurso de méritos. No hay temario de examen. Proceso histórico; no acredita otras convocatorias ni vacantes actuales.';
  call.sourceHash=hash(basesHtml);
  call.documents=[{title:'BON 2022/253/0 · convocatoria y bases',url:BASES,kind:'bases',checkedAt:now,sha256:hash(basesHtml)}];
  return callSchema.parse(call);
}

export async function scrapeAguilarDeCodesServices2022(client:OfficialClient,now:string):Promise<Call[]>{
  const [bases,appointment]=await Promise.all([client.text(BASES),client.text(APPOINTMENT)]);
  return [parseAguilarDeCodesServices2022(bases,appointment,now)];
}
