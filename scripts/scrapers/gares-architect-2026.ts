import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const GARES_ARCHITECT_BON='https://bon.navarra.es/es/anuncio/-/texto/2026/113/19';
export const GARES_ARCHITECT_PAGE='https://www.puentelareina-gares.es/noticias/convocatoria-para-la-provision-mediante-oposicion-de-una-plaza-de-arquitecto-a-tecnico-a-aparejador-a/';

export function parseGaresArchitect2026(bonHtml:string,municipalHtml:string,now:string):Call{
  const $=load(bonHtml);
  const issuer=clean($('p.a-denominacion').first().text());
  const heading=clean($('h2').first().text());
  const paragraphs=$('p').toArray().map(node=>clean($(node).text()));
  const municipal=clean(load(municipalHtml).text());
  if(issuer!=='PUENTE LA REINA'
    ||!heading.includes('113 - 11 de junio de 2026')
    ||!paragraphs.some(value=>value.includes('la plaza de arquitecto/a técnico/a-aparejador/a al servicio del Ayuntamiento de Puente la Reina / Gares'))
    ||!paragraphs.some(value=>value.includes('con carácter laboral'))
    ||!municipal.includes('una plaza de Arquitecto/a Técnico/a – Aparejador/a Municipal')
    ||!municipal.includes('desde el 12 de junio hasta el 11 de julio de 2026')
    ||!municipal.includes('PLAZO FINALIZADO'))
    throw new Error('Garesko arkitekto teknikoaren deialdia edo udal-epea aldatu da');

  const call=baseCall('gares-architect-2026',GARES_ARCHITECT_BON,now,'Navarra');
  call.id=stableId('gares-architect-2026','2026-113-19');
  call.title='Arquitecto/a técnico/a-aparejador/a municipal';
  call.organization='Ayuntamiento de Puente la Reina / Gares';
  call.location='Puente la Reina / Gares';call.province='Navarra';
  call.category='Servicios';call.group='B';call.places=1;
  call.deadline='2026-07-11';call.status='Cerrada';
  call.description='Oposición libre para una plaza laboral fija y constitución de una lista de contratación temporal. La página municipal confirma que el plazo de solicitud terminó el 11 de julio de 2026. El BON original contiene las bases y el temario, pero la página municipal enlaza correcciones posteriores que requieren revisión antes de extraer requisitos o temas. Cobertura de este proceso únicamente.';
  call.sourceHash=hash(bonHtml+'\n'+municipalHtml);
  call.documents=[{title:'BON 2026/113/19 · convocatoria y bases originales',url:GARES_ARCHITECT_BON,kind:'bases',checkedAt:now,sha256:hash(bonHtml)}];
  return callSchema.parse(call);
}

export async function scrapeGaresArchitect2026(client:OfficialClient,now:string):Promise<Call[]>{
  const bon=await client.text(GARES_ARCHITECT_BON);
  const municipal=await client.text(GARES_ARCHITECT_PAGE);
  return [parseGaresArchitect2026(bon,municipal,now)];
}
