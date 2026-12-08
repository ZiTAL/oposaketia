import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='zeberio-library-2022';
export const PAGE='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/zeberio_lib_adm_lagun/es_def/index.shtml';
export const BASES='https://www.ivap.euskadi.eus/contenidos/empleo_publico/zeberio_lib_adm_lagun/es_def/adjuntos/Bases_zeberio.pdf';
const BASES_HASH='e2f0189d5783679d8f0001e957ad3e2e633ba6961f0762f6b941f03ef739b658';

export function parseZeberioLibrary2022(html:string,text:string,sha256:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(text);
  if(!linked||!page.includes('Ayuntamiento de Zeberio')||!page.includes('Auxiliar Administrativo/a y de Biblioteca')
    ||!page.includes('17/05/2023')||!page.includes('13/06/2023')
    ||sha256!==BASES_HASH||!bases.includes('BOB-2022k248-(II-6182)')
    ||!bases.includes('AUXILIAR ADMINISTRATIVO/A Y DE')
    ||!bases.includes('Una plaza de Auxiliar Administrativo/a y de')
    ||!bases.includes('Biblioteca, personal laboral.')
    ||!bases.includes('Graduado escolar, Formación Profesional de')
    ||!bases.includes('1.er grado o equivalente.')
    ||!bases.includes('lingüístico de euskera PL2')
    ||!bases.includes('El sistema de selección será el de concurso'))
    throw new Error('Zeberioko 2022ko liburutegiko laguntzaile-deialdia berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'auxiliar-administrativo-biblioteca-2022');
  call.title='Auxiliar Administrativo/a y de Biblioteca · estabilización 2022';
  call.organization='Ayuntamiento de Zeberio';call.location='Zeberio';call.province='Bizkaia';
  call.category='Administración';call.group='C2';call.places=1;
  call.educationText='Graduado escolar, Formación Profesional de 1.er grado o equivalente.';
  call.acceptedQualifications=['eso'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 2 de euskera preceptivo para la adjudicación del puesto.'];
  call.deadline='2023-06-13';call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Convocatoria histórica de estabilización de una plaza de auxiliar administrativo/a y de biblioteca, personal laboral C2, por turno libre y concurso de méritos. Las bases específicas del BOB 248/2022 exigen Graduado Escolar, FP de primer grado o equivalente y PL2 preceptivo. La ficha de IVAP indica solicitudes del 17/05/2023 al 13/06/2023. No hay temario de oposición; el anexo I es un baremo de méritos. La ficha de IVAP clasifica el contrato como laboral temporal, mientras las bases describen una convocatoria de estabilización. El proceso está cerrado y no acredita vacantes actuales ni cubre otras convocatorias de Zeberio.';
  call.documents=[{title:'BOB 248/2022 · bases generales y específicas de estabilización (II-6182)',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(sha256);
  return callSchema.parse(call);
}

export async function scrapeZeberioLibrary2022(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseZeberioLibrary2022(html,bases.text,bases.sha256,now)];
}
