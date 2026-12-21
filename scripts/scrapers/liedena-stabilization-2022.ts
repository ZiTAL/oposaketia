import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='liedena-stabilization-2022';
export const LIEDENA_BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/237/18';
const EDUCATION='Título de Graduado Escolar, Formación Profesional de primer grado o equivalentes';

export function parseLiedenaStabilization2022(html:string,now:string):Call{
  const $=load(html);
  const text=clean($('body').text());
  const posts=$('tr').toArray().map(row=>$(row).find('th,td').toArray().map(cell=>clean($(cell).text())))
    .filter(row=>row[1]==='Encargado/a del Centro Social y Cultural');
  if(clean($('p.a-denominacion').first().text())!=='LIÉDENA'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 237 - 28 de noviembre de 2022')
    ||!text.includes('AYUNTAMIENTO DE LIÉDENA')
    ||!text.includes('Resolución 2022-0128, de 15 de noviembre')
    ||!text.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||!text.includes('concurso de méritos')
    ||posts.length!==1
    ||posts[0].join('|')!==['1','Encargado/a del Centro Social y Cultural','D','Laboral fijo','100%','Centro Social y Cultural',EDUCATION,'No','No','No'].join('|')
    ||!text.includes('Código del anuncio: L2215408'))
    throw new Error('Liédenako 2022ko deialdia edo oinarriak aldatu dira');

  const call=baseCall(SOURCE,LIEDENA_BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2022-237-18');
  call.title='Encargado/a del Centro Social y Cultural · estabilización 2022';
  call.organization='Ayuntamiento de Liédena';call.location='Liédena';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText=EDUCATION+'.';call.acceptedQualifications=['eso'];
  call.requirements=[call.educationText];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Plaza laboral fija a jornada completa por concurso de méritos de estabilización. El BON 237/2022 publica las bases y fija 15 días naturales para solicitudes desde el día siguiente a su publicación. No se calcula el último día absoluto. No hay prueba ni temario de examen.';
  call.sourceHash=hash(html);
  call.documents=[{title:'BON 2022/237/18 · convocatoria, bases y anexo I',url:LIEDENA_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeLiedenaStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseLiedenaStabilization2022(await client.text(LIEDENA_BASES),now)];
}
