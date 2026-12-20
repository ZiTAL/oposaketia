import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='ergoiena-stabilization-2022';
export const BON='https://bon.navarra.es/es/anuncio/-/texto/2022/225/6';
const post=['4','EMPLEADO DE SERVICIOS MÚLTIPLES','E','LF','100%','EGB / ESO / FORMACIÓN PROFESIONAL 1.º GRADO','EUSKERA B2','NO'];

export function parseErgoienaStabilization2022(html:string,now:string):Call[]{
  const $=load(html);
  const body=clean($('body').text());
  const rows=$('tr').toArray().map(row=>$(row).find('th,td').toArray().map(cell=>clean($(cell).text())));
  const jobs=rows.filter(row=>row[1]==='EMPLEADO DE SERVICIOS MÚLTIPLES');
  if(clean($('p.a-denominacion').first().text())!=='ERGOIENA'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 225 - 14 de noviembre de 2022')
    ||!clean($('p.a-titulo').first().text()).startsWith('Convocatoria para la provisión, mediante concurso de méritos')
    ||!body.includes('ENTIDAD LOCAL CONVOCANTEAYUNTAMIENTO DE ERGOIENA')
    ||!body.includes('El plazo de presentación de solicitudes será en 2024')
    ||!body.includes('15 días naturales contados a partir del día siguiente al de su publicación en la ficha web del Ayuntamiento de Ergoiena')
    ||jobs.length!==1||jobs[0].length!==post.length||jobs[0].some((value,index)=>value!==post[index]))
    throw new Error('Ergoienako 2022ko BON deialdia edo I. eranskina berrikusi behar da');

  const call=baseCall(SOURCE,BON,now,'Navarra');
  call.id=stableId(SOURCE,'4-empleado-servicios-multiples');
  call.title='Empleado/a de servicios múltiples · estabilización 2022';
  call.organization='Ayuntamiento de Ergoiena';call.location='Ergoiena';call.province='Navarra';
  call.category='Servicios';call.group='E';call.places=1;
  call.educationText=post[5];call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[post[5],'Euskera B2 preceptivo'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Plaza laboral fija al 100%, turno libre, por concurso de méritos de estabilización. El BON 225/2022 publicó las bases y el anexo I, pero remitió la apertura de solicitudes a la ficha municipal en 2024: quince días naturales desde aquella publicación, sin fecha absoluta verificada aquí. El proceso recibió nombramiento en 2025, corregido por BON 241/2025 al nivel E. No hay temario de oposición. Esta fuente cubre solo la plaza histórica del anexo I; no verifica vacantes actuales ni la convocatoria de la oferta de 2025.';
  call.sourceHash=hash(html);
  call.documents=[{title:'BON 2022/225/6 · convocatoria, bases y anexo I',url:BON,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return [callSchema.parse(call)];
}

export async function scrapeErgoienaStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  return parseErgoienaStabilization2022(await client.text(BON),now);
}
