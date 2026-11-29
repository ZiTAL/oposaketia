import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const BARASOAIN_PAGE='https://barasoain.net/uncategorized/1-proceso-de-estabilizacion-de-la-plaza-de-empleado-de-servicios-multiples/';
export const BARASOAIN_BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/247/15';

export function parseBarasoain(page:string,bases:string,now:string):Call{
  const municipal=load(page),bon=load(bases);
  const pageText=clean(municipal('h1').first().text());
  const bonTitle=clean(bon('p.a-titulo').first().text());
  const bonText=clean(bon('body').text());
  const row=bon('table.t7-con-rayas-c').first().find('tr').last().find('td').map((_,node)=>clean(bon(node).text())).get();
  if(!pageText.includes('PROCESO DE ESTABILIZACIÓN DE LA PLAZA DE EMPLEADO DE SERVICIOS MÚLTIPLES')
    ||!municipal(`a[href="https://bon.navarra.es/es/boletin/-/sumario/2022/247"]`).length
    ||!clean(municipal('body').text()).includes('Propuesta de nombramiento')
    ||clean(bon('p.a-denominacion').first().text())!=='BARÁSOAIN'
    ||!bonTitle.includes('una plaza vacante, de empleado de servicios múltiples de nivel E')
    ||!clean(bon('h2').first().text()).includes('247 - 12 de diciembre de 2022')
    ||!bonText.includes('Ayuntamiento de Barasoain de 5 de octubre de 2022')
    ||!bonText.includes('El plazo de presentación de solicitudes será de 15 días naturales')
    ||row.join('|')!=='1|Empleado servicios múltiples|E|Laboral|100%|Barasoain|Certificado escolaridad|No|No|Carnet conducir tipo B')
    throw new Error('Barasoaingo udal-deialdia edo BONeko oinarriak aldatu dira');
  const call=baseCall('barasoain',BARASOAIN_BASES,now,'Navarra');
  call.id=stableId('barasoain','2022-247-15-servicios-multiples');
  call.title='Empleado/a de servicios múltiples';call.organization='Ayuntamiento de Barásoain';
  call.location='Barásoain';call.province='Navarra';call.category='Servicios';call.group='E';call.places=1;
  call.educationText='Certificado de escolaridad';call.requirements=['Certificado de escolaridad.','Permiso de conducir B.'];
  call.language=null;call.languageStatus='known';call.status='Cerrada';call.deadline=null;
  call.description='Plaza laboral fija por concurso de méritos. El BON de 12/12/2022 fijó 15 días naturales para solicitudes; el portal municipal publica una propuesta de nombramiento de 2024. No hay temario de examen.';
  call.topics=[];call.syllabusUrl=null;call.sourceHash=hash(page+bases);
  call.documents=[{title:'BON 2022/247/15 · convocatoria y bases',url:BARASOAIN_BASES,kind:'bases',checkedAt:now,sha256:hash(bases)}];
  return callSchema.parse(call);
}

export async function scrapeBarasoain(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(BARASOAIN_PAGE),bases=await client.text(BARASOAIN_BASES);
  return [parseBarasoain(page,bases,now)];
}
