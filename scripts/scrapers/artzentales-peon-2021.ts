import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='artzentales-peon-2021';
export const PAGE='https://www.euskadi.eus/empleo_publico/peona-multiservicios/r61-vedenple/es/';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/artzentales_peon_multi/es_def/adjuntos/Artzentales_Peon_multiservicios.pdf';
const BASES_SHA256='6cd6e48ad9cbee7407fcb5909f0097c08cf6dddf5a14c63849f9c499d6c78f3f';

export function parseArtzentalesPeon2021(pageHtml:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(pageHtml);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(basesText);
  if(!linked||!page.includes('Ayuntamiento de Artzentales')||!page.includes('Peón/a multiservicios')
    ||!page.includes('15/11/2021 - 07/12/2021')||!page.includes('Laboral temporal')
    ||basesHash!==BASES_SHA256||!bases.includes('BOB-2021a219-(II-4235)')
    ||!bases.includes('Ayuntamiento de Artzentales')
    ||!bases.includes('dos puestos de Peón/a multiservicios')
    ||!bases.includes('concurso de méritos'))
    throw new Error('Artzentales 2021 multiservice call requires review');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'bob-2021a219-ii-4235');
  call.title='Peón/a multiservicios · contratación temporal 2021';
  call.organization='Ayuntamiento de Artzentales';call.location='Artzentales';call.province='Bizkaia';
  call.category='Servicios';call.group='Sin clasificar';call.places=2;
  call.educationText='Las bases no especifican una titulación académica concreta.';
  call.acceptedQualifications=[];
  call.requirements=['Consultar las bases oficiales para los requisitos personales de acceso.'];
  call.language=null;call.languageStatus='known';
  call.deadline='2021-12-07';call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Convocatoria histórica de dos puestos laborales temporales de peón/a multiservicios y una relación de aspirantes para futuras necesidades. Selección por concurso de méritos; el euskera se puntúa como mérito, no se indica como requisito. La ficha oficial de Euskadi indica solicitudes del 15/11/2021 al 07/12/2021. Las bases no concretan titulación ni incluyen temario de examen. No se acredita la vigencia actual de la lista ni otras convocatorias municipales.';
  call.documents=[{title:'BOB 219/2021 · convocatoria y bases (II-4235)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeArtzentalesPeon2021(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseArtzentalesPeon2021(page,bases.text,bases.sha256,now)];
}
