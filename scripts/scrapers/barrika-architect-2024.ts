import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='barrika-architect-2024';
export const PAGE='https://www.ivap.euskadi.eus/webivap00-a2enpleg/es/contenidos/empleo_publico/barrika_arki_tek/es_def/index.shtml';
export const BASES='https://www.ivap.euskadi.eus/contenidos/empleo_publico/barrika_arki_tek/es_def/adjuntos/Barrika_Arkit_tek.pdf';
const BASES_HASH='248ded1c29d94cd2b18078cbbf46b3912b256fbe9018c2f6227d3a3ea81d1391';

export function parseBarrikaArchitect2024(html:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(basesText);
  if(!linked||!page.includes('Ayuntamiento de Barrika')
    ||!page.includes('Una plaza de Arquitecto/a Técnico/a a jornada parcial del 67%')
    ||!page.includes('02/12/2024')||!page.includes('31/12/2024')
    ||!page.includes('Perfil lingüístico 3 preceptivo')
    ||basesHash!==BASES_HASH||!bases.includes('BOB-2024a226-(II-6398)')
    ||!bases.includes('Ayuntamiento de Barrika')
    ||!bases.includes('Arquitecto Técnico')
    ||!bases.includes('Se convoca 1 plaza de la subescala técnica')
    ||!bases.includes('la titulación de Arquitecto Técnico')
    ||!bases.includes('El sistema de selección será el de concurso'))
    throw new Error('Barrika architect call or official bases changed');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'architect-2024');
  call.title='Arquitecto/a técnico/a · estabilización 2024';
  call.organization='Ayuntamiento de Barrika';call.location='Barrika';call.province='Bizkaia';
  call.category='Servicios';call.group='A2';call.places=1;
  call.educationText='Arquitectura Técnica.';call.acceptedQualifications=[];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 3 de euskera preceptivo.'];
  call.deadline='2024-12-31';call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Una plaza funcionarial de arquitecto/a técnico/a al 67% de jornada, por concurso de méritos en turno libre de estabilización. La ficha de IVAP indica solicitudes del 02/12/2024 al 31/12/2024 y enlaza las bases BOB 226/2024. El proceso histórico figura en la página municipal con nombramiento posterior; no hay temario de examen. Esta fuente no cubre otras convocatorias de Barrika ni acredita vacantes actuales.';
  call.documents=[{title:'BOB 226/2024 · bases generales y específicas (II-6398)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeBarrikaArchitect2024(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseBarrikaArchitect2024(html,bases.text,bases.sha256,now)];
}
