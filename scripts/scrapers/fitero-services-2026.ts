import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const FITERO_PAGE='https://fitero.es/ayuntamiento/';
export const FITERO_BASES='https://bon.navarra.es/es/anuncio/-/texto/2026/8/18';

export function parseFiteroServices(page:string,bases:string,now:string):Call{
  const municipal=load(page),bon=load(bases);
  const heading=clean(bon('h2').first().text());
  const issuer=clean(bon('p.a-denominacion').first().text());
  const items=bon('p[class^="foral-"]').toArray().map(node=>clean(bon(node).text()));
  const text=items.join(' ');
  const start=items.indexOf('ANEXO II.–TEMARIO');
  const topics=start<0?[]:items.slice(start+1).filter(item=>/^Tema[ .]+\d{1,2}[.\u00ad–-]/.test(item));
  const numbers=topics.map(item=>Number(item.match(/^Tema[ .]+(\d{1,2})/)?.[1]));
  if(!municipal('a[href]').toArray().some(node=>new URL(municipal(node).attr('href')!,FITERO_PAGE).href===FITERO_BASES)
    ||issuer!=='FITERO'||!heading.includes('8 - 13 de enero de 2026')
    ||!text.includes('resolución de alcaldía 478/2025')
    ||!text.includes('una plaza de empleado/a de Servicios Múltiples en régimen laboral, a jornada completa')
    ||!text.includes('título de Graduado en E.S.O., Graduado Escolar, Formación Profesional de Grado Medio o equivalente')
    ||!text.includes('Hallarse en posesión del carné de conducir clase B')
    ||!text.includes('plazo de quince días naturales, a partir del siguiente al de su publicación')
    ||numbers.join(',')!=='1,2,3,4,5,6,7,8,9,10,11,12'
    ||!topics[8].includes('Municipio de Fitero')
    ||!clean(bon('body').text()).includes('Código del anuncio: L2516556'))
    throw new Error('Fiteroko 2026ko zerbitzu anitzeko oinarriak aldatu dira');

  const call=baseCall('fitero-services-2026',FITERO_BASES,now,'Navarra');
  call.id=stableId('fitero-services-2026',FITERO_BASES);
  call.title='Empleado/a de servicios múltiples';call.organization='Ayuntamiento de Fitero';
  call.location='Fitero';call.province='Navarra';call.category='Servicios';call.group='D';call.places=1;
  call.educationText='Graduado en ESO, Graduado Escolar, FP de Grado Medio o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[call.educationText,'Carné de conducir clase B.'];
  call.language=null;call.languageStatus='unknown';call.status='Cerrada';call.deadline=null;
  call.description='Plaza laboral a jornada completa por oposición, con lista subsidiaria para contratación temporal. El BON de 13/01/2026 fijó 15 días naturales para solicitudes desde el día siguiente; no se calcula la fecha final absoluta. El Anexo II publica 12 temas.';
  call.topics=topics;call.syllabusUrl=FITERO_BASES;call.sourceHash=hash(page+bases);
  call.documents=[{title:'BON 2026/8/18 · bases y 12 temas',url:FITERO_BASES,kind:'bases',checkedAt:now,sha256:hash(bases)}];
  return callSchema.parse(call);
}

export async function scrapeFiteroServices(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseFiteroServices(await client.text(FITERO_PAGE),await client.text(FITERO_BASES),now)];
}
