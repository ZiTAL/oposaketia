import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='sunbilla-services-2024';
export const PAGE='https://www.sunbilla.com/index.php/en/saludo-de-la-alcaldesa/convocatorias';
export const BASES='https://www.sunbilla.com/pdf/convocatoria_servicios_multiples.pdf';
export const BASES_HASH='0560f4505190dd437cfad5b8eaea72ba658b4738ac3d4719aeebd7ab2fde0415';

export function parseSunbillaServices2024(html:string,pdf:string,pdfHash:string,now:string):Call{
  const $=load(html);
  const links=$('a[href]').toArray().map(node=>new URL($(node).attr('href')!,PAGE).href);
  const page=clean($('body').text());
  const bases=clean(pdf);
  if(!page.includes('PUESTO DE EMPLEO DE SERVICIOS MÚLTIPLES')
    ||!page.includes('Convocatoria para la constitución, a través de pruebas selectivas')
    ||!links.includes(BASES)
    ||!bases.includes('Resolución número 11 de 24 de octubre de 2024')
    ||!bases.includes('relación de aspirantes al desempeño, mediante contratación temporal')
    ||!bases.includes('Título de Bachillerato o Formación Profesional de Segundo Grado o Equivalente')
    ||!bases.includes('B2 en capacidades Orales, B1 en capacidades escritas')
    ||!bases.includes('permiso de conducir vehículos de la clase B')
    ||!bases.includes('plazo de diez días naturales contados a partir del')
    ||!bases.includes('ANEXO III. –TEMARIO')
    ||pdfHash!==BASES_HASH)throw new Error('Sunbillako 2024ko deialdia edo oinarriak berrikusi behar dira');
  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'resolution-11-2024');
  call.title='Empleado/a de servicios múltiples · lista de contratación temporal';
  call.organization='Ayuntamiento de Sunbilla';call.location='Sunbilla';call.province='Navarra';
  call.category='Servicios';call.group='C';call.places=null;
  call.educationText='Título de Bachillerato o Formación Profesional de Segundo Grado o equivalente.';
  call.acceptedQualifications=['bachiller','fp-superior'];
  call.requirements=[call.educationText,'Euskera B2 oral y B1 escrito.','Permiso de conducir clase B.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Lista de aspirantes para contratación temporal de servicios múltiples, aprobada por Resolución 11/2024. Las bases dan diez días naturales desde el día siguiente a la publicación en el BON, hasta las 13:30 del último día, con prórroga si es inhábil. Convocatoria histórica cerrada; no se calcula una fecha absoluta. El anexo III contiene el temario, con numeración irregular en el PDF.';
  call.topics=[];call.syllabusUrl=BASES;call.sourceHash=hash(html+pdfHash);
  call.documents=[{title:'Bases municipales de servicios múltiples 2024 y anexo III (PDF)',url:BASES,kind:'bases',checkedAt:now,sha256:pdfHash}];
  return callSchema.parse(call);
}

export async function scrapeSunbillaServices2024(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(PAGE);
  const pdf=await pdfText(client,BASES);
  return [parseSunbillaServices2024(html,pdf.text,pdf.sha256,now)];
}
