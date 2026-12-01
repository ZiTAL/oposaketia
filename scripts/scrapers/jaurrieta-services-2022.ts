import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='jaurrieta-services-2022';
export const JAURRIETA_BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/247/31';
const education='Graduado Escolar, Formación profesional de primer grado o equivalente';

export function parseJaurrietaServices2022(html:string,now:string):Call{
  const $=load(html);
  const rows=$('tr').toArray().map(row=>$(row).find('th,td').toArray().map(cell=>clean($(cell).text())));
  const post=rows.filter(row=>row[1]==='Empleado de servicios múltiples');
  const text=clean($('p[class^="foral-"]').text());
  if(clean($('p.a-denominacion').first().text())!=='JAURRIETA'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 247 - 12 de diciembre de 2022')
    ||!clean($('body').text()).includes('ENTIDAD LOCAL CONVOCANTE AYUNTAMIENTO DE JAURRIETA')
    ||post.length!==1
    ||post[0].join('|')!==['1','Empleado de servicios múltiples','D','Laboral fijo','Completa','Ayuntamiento de Jaurrieta',education,'Euskera'].join('|')
    ||!text.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||!text.includes('concurso de méritos'))
    throw new Error('Jaurrietako 2022ko deialdia edo oinarriak aldatu dira');

  const call=baseCall(SOURCE,JAURRIETA_BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2022-247-31');
  call.title='Empleado/a de servicios múltiples';
  call.organization='Ayuntamiento de Jaurrieta';call.location='Jaurrieta';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText=education+'.';call.acceptedQualifications=['eso'];
  call.requirements=[education+'.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso de méritos de estabilización para una plaza laboral fija a jornada completa. El BON 247/2022 publica las bases y fija 15 días naturales para solicitudes desde el día siguiente a su publicación; no se calcula un último día absoluto. El euskera figura como mérito, no como requisito. No hay temario de examen publicado. Proceso histórico; no implica admisión abierta.';
  call.sourceHash=hash(html);
  call.documents=[{title:'BON 2022/247/31 · convocatoria y bases',url:JAURRIETA_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeJaurrietaServices2022(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseJaurrietaServices2022(await client.text(JAURRIETA_BASES),now)];
}
