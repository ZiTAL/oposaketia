import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const EZPROGUI_PAGE='https://ayuntamientoezprogui.es/el-ayuntamiento/proceso-de-estabilizacion';
export const EZPROGUI_BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/231/14';
const appointment='https://ayuntamientoezprogui.es/wp-content/uploads/2024/12/BON-nombramiento.pdf';

export function parseEzprogui2022(page:string,bases:string,now:string):Call{
  const municipal=load(page),bon=load(bases);
  const title=clean(bon('p.a-titulo').first().text());
  const legal=clean(bon('body').text());
  const row=bon('table.t7-con-rayas-c').first().find('tr').last().find('td').map((_,node)=>clean(bon(node).text())).get();
  if(clean(municipal('h1').first().text())!=='Proceso de estabilización'
    ||!municipal(`a[href="${EZPROGUI_BASES}"]`).length
    ||!municipal(`a[href="${appointment}"]`).length
    ||clean(bon('p.a-denominacion').first().text())!=='EZPROGUI'
    ||!clean(bon('h2').first().text()).includes('231 - 21 de noviembre de 2022')
    ||!title.startsWith('Resolución número 11, de 9 de noviembre de 2022, de alcaldía-presidencia')
    ||!title.includes('concurso de méritos')
    ||!legal.includes('El plazo de presentación de solicitudes será de 15 días naturales')
    ||!legal.includes('Todas las plazas ofertadas se cubrirán por el turno libre')
    ||!legal.includes('Nacionalidad española requerida (indicar el número de la/s plaza/s): 1')
    ||row.join('|')!=='1|Oficial administrativo|C|Funcionario|40%|Ayuntamiento de Ezprogui|Título de Bachillerato, título de Formación Profesional de segundo grado o equivalente|Carnet de conducir B')
    throw new Error('Ezproguiko deialdia edo BONeko oinarriak aldatu dira');

  const call=baseCall('ezprogui-2022',EZPROGUI_BASES,now,'Navarra');
  call.id=stableId('ezprogui-2022',EZPROGUI_BASES);
  call.title='Oficial administrativo/a · estabilización 2022';
  call.organization='Ayuntamiento de Ezprogui';call.location='Ezprogui';call.province='Navarra';
  call.category='Administración';call.group='C';call.places=1;
  call.educationText='Título de Bachillerato, título de Formación Profesional de segundo grado o equivalente.';
  call.acceptedQualifications=['bachiller','fp-superior'];
  call.requirements=[call.educationText,'Carnet de conducir B.','Nacionalidad española.'];
  call.language=null;call.languageStatus='unknown';call.status='Cerrada';call.deadline=null;
  call.description='Plaza funcionarial al 40% mediante concurso de méritos, en turno libre. El BON de 21/11/2022 fijó 15 días naturales para solicitudes; el portal municipal publica el nombramiento de 2024. Proceso histórico cerrado. No hay prueba teórica ni temario de examen.';
  call.topics=[];call.syllabusUrl=null;call.sourceHash=hash(page+bases);
  call.documents=[{title:'BON 2022/231/14 · convocatoria y bases',url:EZPROGUI_BASES,kind:'bases',checkedAt:now,sha256:hash(bases)}];
  return callSchema.parse(call);
}

export async function scrapeEzprogui2022(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(EZPROGUI_PAGE),bases=await client.text(EZPROGUI_BASES);
  return [parseEzprogui2022(page,bases,now)];
}
