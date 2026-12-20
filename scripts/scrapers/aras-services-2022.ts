import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const ARAS_BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/253/4';
export const ARAS_APPOINTMENT='https://bon.navarra.es/es/anuncio/-/texto/2024/252/40';

export function parseArasServices2022(bases:string,appointment:string,now:string):Call{
  const bon=load(bases),result=load(appointment);
  const title=clean(bon('p.a-titulo').first().text());
  const body=clean(bon('body').text());
  const appointmentBody=clean(result('body').text());
  const row=bon('table.t7-con-rayas-c tr').last().find('td').map((_,node)=>clean(bon(node).text())).get();
  if(clean(bon('p.a-denominacion').first().text())!=='ARAS'
    ||!clean(bon('h2').first().text()).includes('253 - 19 de diciembre de 2022')
    ||!title.includes('Ayuntamiento de Aras')
    ||!title.includes('mediante concurso de méritos')
    ||!body.includes('ENTIDAD LOCAL CONVOCANTE: AYUNTAMIENTO DE ARAS')
    ||!body.includes('El plazo de presentación de solicitudes será de 15 días naturales')
    ||row.join('|')!=='Empleado municipal de servicios múltiples|E|Laboral|A tiempo parcial (10 horas)|Brigada municipal|Certificado de Escolaridad o equivalente'
    ||clean(result('p.a-denominacion').first().text())!=='ARAS'
    ||!clean(result('h2').first().text()).includes('252 - 13 de diciembre de 2024')
    ||!clean(result('p.a-titulo').first().text()).includes('Nombramiento')
    ||!appointmentBody.includes('Boletín Oficial de Navarra extraordinario número 253, de 19 de diciembre de 2022')
    ||!appointmentBody.includes('empleado de servicios múltiples. Nivel E. Jornada a tiempo parcial (10 horas semanales)')
    ||!appointmentBody.includes('23 de diciembre de 2024'))
    throw new Error('Arasko BONeko oinarriak edo izendapena aldatu dira');

  const call=baseCall('aras-services-2022',ARAS_BASES,now,'Navarra');
  call.id=stableId('aras-services-2022','2022-253-4-servicios-multiples');
  call.title='Empleado/a municipal de servicios múltiples';
  call.organization='Ayuntamiento de Aras';call.location='Aras';call.province='Navarra';
  call.category='Servicios';call.group='E';call.places=1;
  call.educationText='Certificado de Escolaridad o equivalente';
  call.requirements=['Certificado de Escolaridad o equivalente.','Nacionalidad española.','No haber sido condenado/a por delito contra la libertad e indemnidad sexual o trata de seres humanos.'];
  call.language=null;call.languageStatus='unknown';call.status='Cerrada';call.deadline=null;
  call.topics=[];call.syllabusUrl=null;
  call.description='Plaza laboral a tiempo parcial (10 horas semanales) de estabilización por concurso de méritos. El BON de 19/12/2022 concedió 15 días naturales para solicitudes. Un anuncio de nombramiento de 2024 acredita que el proceso terminó. Ese anuncio lo llama concurso-oposición, mientras las bases publicadas lo llaman concurso de méritos; se conserva el procedimiento de las bases. No se publica temario de examen.';
  call.sourceHash=hash(bases+appointment);
  call.documents=[{title:'BON 2022/253/4 · convocatoria y bases',url:ARAS_BASES,kind:'bases',checkedAt:now,sha256:hash(bases)}];
  return callSchema.parse(call);
}

export async function scrapeArasServices2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await client.text(ARAS_BASES),appointment=await client.text(ARAS_APPOINTMENT);
  return [parseArasServices2022(bases,appointment,now)];
}
