import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='zaratamo-library-2022';
export const PAGE='https://www.euskadi.eus/web01-sedeopec/es/contenidos/empleo_publico/zaratamo_procesos_estabi/es_def/index.shtml';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/zaratamo_procesos_estabi/es_def/adjuntos/Bases_Zaratamo_Varias_plazas.pdf';
const BASES_HASH='170ec82668104d5e405b18c0387532bf695ccef3788a0bd28eede4f6983d6165';

export function parseZaratamoLibrary2022(html:string,text:string,sha256:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(text);
  if(!linked||!page.includes('Ayuntamiento de Zaratamo')||!page.includes('Auxiliar de biblioteca')
    ||!page.includes('01/03/2024')||!page.includes('02/04/2024')
    ||sha256!==BASES_HASH||!bases.includes('BOB-2022k248-(II-6208)')
    ||!bases.includes('Se convocan 1 plaza de la subescala servicios especiales')
    ||!bases.includes('Auxiliar de Biblioteca')||!bases.includes('PL: 2. Fecha precep.: 31/12/2017')
    ||!bases.includes('la titulación de Graduado escolar, FP1 o equivalente')
    ||!bases.includes('El sistema de selección será el de concurso'))
    throw new Error('Zaratamoko 2022ko liburutegiko laguntzailearen deialdia berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'auxiliar-biblioteca-2022');
  call.title='Auxiliar de Biblioteca · estabilización 2022';
  call.organization='Ayuntamiento de Zaratamo';call.location='Zaratamo';call.province='Bizkaia';
  call.category='Servicios';call.group='Sin clasificar';call.places=1;
  call.educationText='Graduado escolar, FP1 o equivalente.';call.acceptedQualifications=[];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 2 de euskera preceptivo para la adjudicación del puesto.'];
  call.deadline='2024-04-02';call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Una plaza funcionarial histórica de Auxiliar de Biblioteca al 50 % de jornada, por turno libre y concurso de méritos de estabilización. Las bases específicas del BOB 248/2022 exigen Graduado escolar, FP1 o equivalente y asignan al puesto PL2 con fecha de preceptividad 31/12/2017. La ficha de Euskadi indica solicitudes del 01/03/2024 al 02/04/2024. No hay temario de oposición; los anexos contienen baremos de méritos. No acredita vacantes actuales ni cubre las demás plazas de la convocatoria o del municipio.';
  call.documents=[{title:'BOB 248/2022 · bases generales y específicas de estabilización (II-6208)',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(sha256);
  return callSchema.parse(call);
}

export async function scrapeZaratamoLibrary2022(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseZaratamoLibrary2022(html,bases.text,bases.sha256,now)];
}
