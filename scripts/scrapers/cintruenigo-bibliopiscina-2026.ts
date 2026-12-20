import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='cintruenigo-bibliopiscina-2026';
export const PAGE='https://www.cintruenigo.com/actualidad/';
export const BASES='https://www.cintruenigo.com/wp-content/uploads/2026/06/CONVOCATORIA-BIBLIOPISCINA-26.pdf';
const BASES_HASH='e00ecde0d700f3cf7ae490153fa34fd721123fa3047b3efabdbaed461fb9375a';

export function parseCintruenigoBibliopiscina2026(html:string,pdf:string,sha256:string,now:string):Call{
  const $=load(html);
  const linked=$('a[href]').filter((_,node)=>{
    const href=$(node).attr('href')?.split('#')[0];
    return href===BASES&&clean($(node).text()).includes('BIBLIOPISCINA 2026');
  }).length>0;
  const bases=clean(pdf);
  if(!linked||sha256!==BASES_HASH
    ||!bases.includes('CONVOCATORIA CONTRATACIÓN CON CARÁCTER TEMPORAL DE PERSONAL PARA LA BIBLIOPISCINA 2026')
    ||!bases.includes('DEL 13 DE JULIO AL 14 DE AGOSTO')
    ||!bases.includes('PLAZO de solicitud hasta el 3 de julio incluido')
    ||!bases.includes('estar empadronado en Cintruenigo con anterioridad al 1 de enero del año en curso')
    ||!bases.includes('nacidos entre 1996 y 2007')
    ||!bases.includes('Estar en situación de desempleo')
    ||!bases.includes('titulación mínima de Bachillerato o Ciclo de Formación Grado Medio'))
    throw new Error('Cintruenigoko 2026ko Bibliopiscinako deialdia edo oinarriak aldatu dira');

  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'2026-bibliopiscina');
  call.title='Personal de Bibliopiscina · contratación temporal 2026';
  call.organization='Ayuntamiento de Cintruénigo';call.location='Cintruénigo';call.province='Navarra';
  call.category='Servicios';call.places=null;
  call.educationText='Bachillerato o ciclo de Formación Profesional de Grado Medio.';
  call.acceptedQualifications=['bachiller','fp-medio'];
  call.requirements=[call.educationText,'Empadronamiento en Cintruénigo anterior al 1 de enero de 2026.','Nacimiento entre 1996 y 2007.','Situación de desempleo.'];
  call.deadline='2026-07-03';call.status='Cerrada';
  call.description='Contratación temporal para la Bibliopiscina del 13 de julio al 14 de agosto de 2026. Las bases municipales fijan la entrega del currículo documentado en el Complejo Deportivo de Cintruénigo hasta el 3 de julio. La selección valora expediente académico, formación complementaria y voluntariado; no publica temario ni número de plazas. Esta fuente cubre sólo la convocatoria histórica de 2026.';
  call.sourceHash=hash(html+BASES_HASH);
  call.documents=[{title:'Convocatoria y bases de Bibliopiscina 2026',url:BASES,kind:'bases',checkedAt:now,sha256:BASES_HASH}];
  return callSchema.parse(call);
}

export async function scrapeCintruenigoBibliopiscina2026(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(PAGE),bases=await pdfText(client,BASES);
  return [parseCintruenigoBibliopiscina2026(html,bases.text,bases.sha256,now)];
}
