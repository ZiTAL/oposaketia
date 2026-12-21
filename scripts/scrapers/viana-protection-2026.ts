import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,stableId} from './shared';

export const VIANA_BASES='https://bon.navarra.es/es/anuncio/-/texto/2026/206/26';
export const VIANA_DETAIL='https://www.viana.es/concurso-oposicion-de-dos-plazas-de-auxiliar-de-proteccion-ciudadana/';

export function parseVianaProtection2026(html:string,detailHtml:string,now:string):Call{
  const $=load(html);
  const paragraphs=$('p').toArray().map(node=>clean($(node).text())).filter(Boolean);
  const text=paragraphs.join(' ');
  const listItems=$('li').toArray().map(node=>clean($(node).text()));
  const start=paragraphs.indexOf('ANEXO II.–TEMARIO');
  const end=paragraphs.findIndex((value,index)=>index>start&&/^ANEXO III\b/.test(value));
  const topics=(end<0?paragraphs.slice(start+1):paragraphs.slice(start+1,end)).filter(value=>/^\d+\.\–/.test(value));
  const education='graduado escolar, graduado en ESO, formación profesional de primer grado o equivalente';
  const detail=load(detailHtml);
  const detailBody=detail('.mt-3').filter((_,node)=>detail(node).find(`a[href="${VIANA_BASES}"]`).length>0).first();
  const detailText=clean(detailBody.text());
  const detailLinks=detailBody.find('a[href]').toArray().map(node=>detail(node).attr('href'));
  if(clean($('p.a-denominacion').first().text())!=='VIANA'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 206 - 15 de octubre de 2026')
    ||!text.includes('concurso-oposición de dos plazas de auxiliar de protección ciudadana')
    ||!listItems.includes('1 plaza en el turno libre.')
    ||!listItems.includes('1 plaza en el turno de promoción.')
    ||!text.includes(education)
    ||!text.includes('Estar en posesión del permiso de conducir clase B.')
    ||!text.includes('veinte días naturales contados a partir del día siguiente al de su publicación')
    ||!paragraphs.includes('Código del anuncio: L2612909')
    ||!detailText.includes('Plazo presentación de instancias: del 16-10-2026 al 4-11-2026.')
    ||!detailLinks.includes(VIANA_BASES)
    ||topics.length!==10
    ||topics.map(value=>Number(value.match(/^(\d+)/)?.[1])).join(',')!=='1,2,3,4,5,6,7,8,9,10')
    throw new Error('Vianako 2026ko deialdia edo oinarriak aldatu dira');

  const call=baseCall('viana-protection-2026',VIANA_BASES,now,'Navarra');
  call.id=stableId('viana-protection-2026','2026-206-26');
  call.title='Auxiliar de protección ciudadana';
  call.organization='Ayuntamiento de Viana';call.location='Viana';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=2;
  call.educationText='Graduado Escolar, ESO, FP1 o equivalente.';
  call.acceptedQualifications=educationIds(call.educationText);
  call.requirements=[call.educationText,'Permiso de conducir clase B.'];
  call.deadline='2026-11-04';call.status='Cerrada';
  call.description='Concurso-oposición de dos plazas funcionariales: una en turno libre y una en promoción. El plazo municipal de solicitudes terminó el 04/11/2026. Solo se cubre este proceso histórico; las condiciones de cada turno figuran en las bases.';
  call.topics=topics;call.syllabusUrl=VIANA_BASES;call.sourceHash=hash(html+detailHtml);
  call.documents=[{title:'BON 2026/206/26 · convocatoria, bases y diez temas',url:VIANA_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeVianaProtection2026(client:OfficialClient,now:string):Promise<Call[]>{
  const [bases,detail]=await Promise.all([client.text(VIANA_BASES),client.text(VIANA_DETAIL)]);
  return [parseVianaProtection2026(bases,detail,now)];
}
