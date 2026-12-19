import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='arratzua-ubarrundia-peons-2025';
export const PAGE='https://arratzua-ubarrundia.eus/es/ayuntamiento/empleo-publico';
export const NOTICE='https://arratzua-ubarrundia.eus/documents/2773221/16ac9942-cc21-2523-808f-04a97ca6911a';
const NOTICE_HASH='79d66e1325c2efd659f155fe6154566eed5d6307d5619b8f663e4996960a9449';

export function parseArratzuaUbarrundiaPeons2025(html:string,text:string,sha256:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===NOTICE);
  const notice=clean(text);
  if(!linked||!page.includes('Contratación peones')
    ||sha256!==NOTICE_HASH
    ||!notice.includes('AYUNTAMIENTO DE ARRATZUA UBARRUNDIA')
    ||!notice.includes('CONTRATACIÓN DE DOS PERSONAS')
    ||!notice.includes('JARDINERÍA')
    ||!notice.includes('ALBAÑILERÍA DURANTE TRES MESES')
    ||!notice.includes('Oferta nº 162025009845')
    ||!notice.includes('24/09/2025'))
    throw new Error('Arratzua-Ubarrundia: revisar el bando de peones de 2025');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'lanbide-162025009845');
  call.title='Peón/a de jardinería y albañilería · contratación temporal 2025';
  call.organization='Ayuntamiento de Arratzua-Ubarrundia';
  call.location='Arratzua-Ubarrundia';call.province='Araba / Álava';
  call.category='Servicios';call.places=2;
  call.educationText='El bando no especifica una titulación de acceso.';
  call.acceptedQualifications=[];
  call.requirements=['Estar en desempleo e inscrito/a como demandante de empleo en Lanbide.','Estar empadronado/a desde hace al menos seis meses en Arratzua-Ubarrundia o en otro municipio de la Cuadrilla de Estribaciones del Gorbea.','Tener permiso de conducir B y disponibilidad de vehículo o acreditar otro medio de desplazamiento.'];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Bando municipal firmado el 24/09/2025 para contratar dos personas a media jornada durante tres meses, de octubre a diciembre de 2025. La selección se hizo entre personas inscritas en Lanbide como peón general, mediante la oferta 162025009845. El euskera B1 se valora como mérito, no como requisito. El bando no publica plazo de solicitud, titulación exigida ni temario. Esta ficha histórica no acredita una oferta vigente ni cubre otros procesos municipales.';
  call.documents=[{title:'Ayuntamiento de Arratzua-Ubarrundia · bando de contratación de dos peones de 2025',url:NOTICE,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(text);
  return callSchema.parse(call);
}

export async function scrapeArratzuaUbarrundiaPeons2025(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const notice=await pdfText(client,NOTICE);
  return [parseArratzuaUbarrundiaPeons2025(html,notice.text,notice.sha256,now)];
}
