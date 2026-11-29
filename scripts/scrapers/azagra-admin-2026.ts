import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const AZAGRA_BASES='https://bon.navarra.es/es/anuncio/-/texto/2026/159/16';

export function parseAzagraAdmin2026(html:string,now:string):Call{
  const $=load(html);
  const issuer=clean($('p.a-denominacion').first().text());
  const title=clean($('p.a-titulo').first().text());
  const header=$('h2').toArray().map(node=>clean($(node).text())).find(value=>value.startsWith('BOLETÍN Nº'))??'';
  const paragraphs=$('p[class^="foral-"]').toArray().map(node=>clean($(node).text())).filter(Boolean);
  const start=paragraphs.indexOf('ANEXO I.–TEMARIO');
  const topics:string[]=[];
  for(const paragraph of paragraphs.slice(start+1)){
    if(/^ANEXO\s+[IVX]+/i.test(paragraph))break;
    if(/^\d{1,2}\.\s*[–-]/.test(paragraph))topics.push(paragraph);
    else if(topics.length)topics[topics.length-1]+=' '+paragraph;
  }
  if(issuer!=='AZAGRA'
    ||!title.startsWith('Oposición, en régimen laboral, de una plaza de oficial administrativo')
    ||!header.includes('159 - 13 de agosto de 2026')
    ||!paragraphs.some(p=>p.includes('Resolución número 388, de fecha 29 de julio de 2026'))
    ||!paragraphs.some(p=>p.includes('destinado al Área de Hacienda-Contabilidad-Laboral para el Ayuntamiento de Azagra'))
    ||!paragraphs.some(p=>p.includes('nivel C a tenor'))
    ||!paragraphs.some(p=>p.includes('título de Bachiller, Formación Profesional de Segundo Grado o equivalente'))
    ||!paragraphs.some(p=>p.includes('20 días naturales contados a partir del día siguiente al de su publicación'))
    ||start<0||topics.length!==20
    ||topics.some((topic,i)=>!new RegExp(`^${i+1}\\.\\s*[–-]`).test(topic))
    ||!topics[17].includes('Ordenanzas fiscales municipales de Azagra'))throw new Error('Azagrako administrari ofizialaren BONeko oinarriak edo 20 gaiak aldatu dira');

  const call=baseCall('azagra-admin-2026',AZAGRA_BASES,now,'Navarra');
  call.id=stableId('azagra-admin-2026','2026-159-16-oficial-administrativo');
  call.title='Oficial administrativo/a · Hacienda, Contabilidad y Laboral';
  call.organization='Ayuntamiento de Azagra';call.location='Azagra';call.province='Navarra';
  call.category='Administración';call.group='C';call.places=1;
  call.educationText='Bachiller, Formación Profesional de Segundo Grado o equivalente.';
  call.acceptedQualifications=['bachiller','fp-superior'];
  call.deadline='2026-09-02';call.status=now.slice(0,10)<=call.deadline?'Abierta':'Cerrada';
  call.languageStatus='known';call.requirements=[call.educationText];
  call.description='Plaza laboral a jornada completa mediante oposición. Las bases del BON de 13/08/2026 fijan 20 días naturales para solicitarla, hasta el 02/09/2026, y publican 20 temas en el anexo I.';
  call.topics=topics;call.syllabusUrl=AZAGRA_BASES;call.sourceHash=hash(html);
  call.documents=[{title:'BON 2026/159/16 · convocatoria, bases y 20 temas',url:AZAGRA_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeAzagraAdmin2026(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseAzagraAdmin2026(await client.text(AZAGRA_BASES),now)];
}
