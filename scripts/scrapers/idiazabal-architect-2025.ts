import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='idiazabal-architect-2025';
export const PAGE='https://www.idiazabal.eus/eu/-/3431453-2-1';
export const BASES='https://www.idiazabal.eus/documents/3430230/0/GAOArkitekto.pdf/bb2f4978-c976-3329-63d0-ce0def11ae7e?t=1742193989951';
const BASES_HASH='3c3ab1e67b158249cfd19e0ed5e2702d13024aa3ddb5fa4bd9b56123c2b95adf';

export function parseIdiazabalArchitect2025(html:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(html);
  const page=clean($('.journal-content-article').text());
  const linked=$('.journal-content-article a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(basesText);
  if(!linked||!page.includes('Idiazabalgo eta Ormaiztegiko udalerako Arkitekto lanpostua')
    ||!page.includes('GAO 2026-03-24')
    ||basesHash!==BASES_HASH
    ||!bases.includes('una (1) plaza')
    ||!bases.includes('para los Ayuntamientos de Idiazabal e Ormaiztegi')
    ||!bases.includes('Grupo: A1.')
    ||!bases.includes('Grado en arquitectura superior')
    ||!bases.includes('Perfil lingüístico: 4 preceptivo.')
    ||!bases.includes('Dedicación: Completa (80 % Ayuntamiento de Idiazabal,')
    ||!bases.includes('dentro del plazo de 20 días hábiles')
    ||!bases.includes('TEMARIO GENERAL')
    ||!bases.includes('TEMARIO ESPECÍFICO'))
    throw new Error('Idiazabal: revisar la convocatoria conjunta de arquitectura de 2025');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'architect-idiazabal-ormaiztegi-2025');
  call.title='Arquitecto/a superior de Idiazabal y Ormaiztegi · 2025';
  call.organization='Ayuntamientos de Idiazabal y Ormaiztegi';
  call.location='Idiazabal y Ormaiztegi';call.province='Gipuzkoa';
  call.category='Servicios';call.group='A1';call.places=1;
  call.educationText='Grado en Arquitectura Superior o título equivalente habilitante para ejercer la profesión regulada de arquitecto/a.';
  call.acceptedQualifications=['arquitectura'];
  call.requirements=[call.educationText,'Perfil lingüístico 4 de euskera, preceptivo.'];
  call.language={name:'euskera',level:'C2'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;call.topics=[];
  call.description='Convocatoria histórica de una plaza A1 de arquitecto/a superior por concurso-oposición de la agrupación de Idiazabal y Ormaiztegi. Jornada completa repartida 80 % en Idiazabal y 20 % en Ormaiztegi. Las bases del BOG 41/2025 incluyen temarios general y específico y establecen veinte días hábiles desde el extracto del BOE; una corrección posterior amplió el plazo, por lo que no se infiere una fecha absoluta. La página municipal publica actuaciones de selección hasta 2026. Esta ficha no cubre las demás convocatorias municipales ni acredita vacantes actuales.';
  call.documents=[{title:'BOG 41/2025 · convocatoria, bases y temarios de arquitecto/a',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeIdiazabalArchitect2025(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseIdiazabalArchitect2025(html,bases.text,bases.sha256,now)];
}
