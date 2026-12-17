import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='elgeta-cleaners-pool-2024';
export const PAGE='https://www.elgeta.eus/eu/tramiteak/lan-eskaintza-publikoa';
export const BASES='https://www.elgeta.eus/eu/tramiteak/lan-eskaintza-publikoa/1-bog-deialdia.pdf';
const BASES_HASH='cbc8843253de29e2922b15cd80747f4b76e9ea45c672d28ee60400ae91e68e98';

export function parseElgetaCleanersPool2024(html:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(html);
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const page=clean($('body').text());
  const bases=clean(basesText);
  if(!linked||!page.includes('Udal eraikinen garbiketarako lan-poltsaren handitzea')
    ||basesHash!==BASES_HASH
    ||!bases.includes('AYUNTAMIENTO DE ELGETA')
    ||!bases.includes('Ampliación de la bolsa de trabajo de limpiadores/as')
    ||!bases.includes('Miércoles, a 28 de febrero de 2024')
    ||!bases.includes('Poseer, como mínimo, el Certificado de Escolaridad')
    ||!bases.includes('Euskarako 1. hizkuntza eskakizuna')
    ||!bases.includes('de inscripción será de 20 días hábiles')
    ||!bases.includes('La selección se realizará mediante concurso.'))
    throw new Error('Elgeta: revisar la bolsa de limpiadores/as de 2024');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'cleaners-pool-2024');
  call.title='Bolsa de limpiadores/as de edificios municipales · ampliación 2024';
  call.organization='Ayuntamiento de Elgeta';call.location='Elgeta';call.province='Gipuzkoa';
  call.category='Servicios';call.group='Sin clasificar';call.places=null;
  call.educationText='Certificado de Escolaridad o título legalmente equivalente.';
  call.acceptedQualifications=[];
  call.language={name:'euskera',level:'B1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 1 de euskera acreditado.'];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Ampliación histórica de la bolsa municipal de limpiadores/as para cubrir posibles vacantes temporales, por concurso abierto. Las bases se publicaron en el BOG 42/2024 y fijaron veinte días hábiles desde el día siguiente a su publicación para solicitar; no se calcula un cierre absoluto. La bolsa de 2017 tiene prioridad sobre esta ampliación. No se acredita la vigencia actual de la bolsa ni una vacante fija o actual. No hay temario de examen.';
  call.documents=[{title:'BOG 42/2024 · convocatoria y bases de la ampliación de la bolsa de limpiadores/as',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeElgetaCleanersPool2024(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseElgetaCleanersPool2024(html,bases.text,bases.sha256,now)];
}
