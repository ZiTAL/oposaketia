import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='javier-admin-2022';
export const JAVIER_BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/225/10';
export const JAVIER_APPOINTMENT='https://bon.navarra.es/es/anuncio/-/texto/2023/220/16';
const education='Título de Bachillerato, título de Formación Profesional de segundo grado o equivalente';

export function parseJavierAdmin2022(bases:string,appointment:string,now:string):Call{
  const bon=load(bases),result=load(appointment);
  const rows=bon('tr').toArray().map(row=>bon(row).find('th,td').toArray().map(cell=>clean(bon(cell).text())));
  const posts=rows.filter(row=>row[1]==='Oficial administrativo');
  const legal=clean(bon('body').text());
  const final=clean(result('body').text());
  if(clean(bon('p.a-denominacion').first().text())!=='JAVIER'
    ||!clean(bon('h2').first().text()).includes('BOLETÍN Nº 225 - 14 de noviembre de 2022')
    ||!/ENTIDAD LOCAL CONVOCANTE\s*AYUNTAMIENTO DE JAVIER/.test(legal)
    ||!legal.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||!legal.includes('concurso de méritos')
    ||!legal.includes('Nacionalidad española requerida (indicar el número de la/s plaza/s): 1')
    ||posts.length!==1
    ||posts[0].join('|')!==['1','Oficial administrativo','C','Funcionario','30%','Ayuntamiento de Javier',education,'Carnet de conducir B'].join('|')
    ||clean(result('p.a-denominacion').first().text())!=='JAVIER'
    ||!final.includes('Ayuntamiento de Javier')
    ||!final.includes('oficial administrativo/a')
    ||!final.includes('24 de octubre de 2023 para la toma de posesión'))
    throw new Error('Javierko 2022ko deialdia edo izendapena aldatu dira');

  const call=baseCall(SOURCE,JAVIER_BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2022-225-10');
  call.title='Oficial administrativo/a · estabilización 2022';
  call.organization='Ayuntamiento de Javier';call.location='Javier';call.province='Navarra';
  call.category='Administración';call.group='C';call.places=1;
  call.educationText=education+'.';call.acceptedQualifications=['bachiller','fp-superior'];
  call.requirements=[education+'.','Carnet de conducir B.','Nacionalidad española.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Plaza funcionarial al 30% mediante concurso de méritos de estabilización. El BON 225/2022 fija 15 días naturales para solicitudes desde el día siguiente a su publicación; no se calcula un último día absoluto. El BON 220/2023 publica el nombramiento y la toma de posesión. No hay prueba teórica ni temario de examen.';
  call.sourceHash=hash(bases+appointment);
  call.documents=[{title:'BON 2022/225/10 · convocatoria y bases',url:JAVIER_BASES,kind:'bases',checkedAt:now,sha256:hash(bases)}];
  return callSchema.parse(call);
}

export async function scrapeJavierAdmin2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await client.text(JAVIER_BASES),appointment=await client.text(JAVIER_APPOINTMENT);
  return [parseJavierAdmin2022(bases,appointment,now)];
}
