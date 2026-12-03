import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,stableId} from './shared';

const SOURCE='roncal-services-2025';
export const RONCAL_BASES='https://bon.navarra.es/es/anuncio/-/texto/2025/95/29';

export function parseRoncalServices2025(html:string,now:string):Call{
  const $=load(html);
  const paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get();
  const text=paragraphs.join('\n');
  const annex=paragraphs.indexOf('ANEXO II.–TEMARIO');
  const topics=annex<0?[]:paragraphs.slice(annex+1).filter(value=>/^Tema \d+\.–/.test(value));
  const numbers=topics.map(value=>Number(value.match(/^Tema (\d+)/)?.[1]));
  const education='Graduado Escolar, Graduado en ESO, Formación Profesional de primer grado o equivalente.';
  if(clean($('p.a-denominacion').first().text())!=='RONCAL'
    ||!clean($('p.a-titulo').first().text()).includes('un puesto de trabajo de empleado / a de servicios múltiples en régimen laboral fijo, a jornada parcial y de un puesto de trabajo de empleado/a de servicios múltiples en régimen laboral fijo, a jornada completa')
    ||!$('h2').map((_,node)=>clean($(node).text())).get().some(value=>value.includes('BOLETÍN Nº 95 - 15 de mayo de 2025'))
    ||!text.includes('Ayuntamiento de Roncal / Erronkari')
    ||!text.includes('una plaza de puesto de trabajo a jornada parcial')
    ||!text.includes('una plaza de puesto de trabajo a jornada completa')
    ||!text.includes('servicios múltiples, nivel D')
    ||!text.includes('jornada parcial el régimen de jornada de trabajo será del 50%')
    ||!text.includes('jornada completa el régimen de jornada de trabajo será del 100%')
    ||!text.includes(education)
    ||!text.includes('Disponer del permiso de conducir de la clase B1.')
    ||!text.includes('15 días naturales, contados a partir del día siguiente de la publicación')
    ||numbers.join(',')!==Array.from({length:12},(_,i)=>i+1).join(','))
    throw new Error('Erronkariko 2025eko deialdia, oinarriak edo 12 gaiak aldatu dira');

  const call=baseCall(SOURCE,RONCAL_BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2025-95-29');
  call.title='Empleado/a de servicios múltiples · jornada parcial y completa';
  call.organization='Ayuntamiento de Roncal / Erronkari';
  call.location='Roncal / Erronkari';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=2;
  call.educationText=education;call.acceptedQualifications=educationIds(education);
  call.requirements=[education,'Permiso de conducir de la clase B1, según las bases.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de dos plazas laborales fijas: una al 50 % y otra al 100 % de jornada. Las bases del BON 95/2025 fijan 15 días naturales desde el día siguiente a su publicación para solicitar; el plazo histórico está cerrado y no se calcula un último día absoluto. El proceso también prevé una bolsa temporal. Sólo se cubre esta convocatoria.';
  call.topics=topics;call.syllabusUrl=RONCAL_BASES;call.sourceHash=hash(html);
  call.documents=[{title:'BON 2025/95/29 · convocatoria, bases y 12 temas',url:RONCAL_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeRoncalServices2025(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseRoncalServices2025(await client.text(RONCAL_BASES),now)];
}
