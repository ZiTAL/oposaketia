import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='bargota-peon-2023';
export const PAGE='https://bargota.es/bando-contratacion-de-peon-2/';
export const BANDO='https://bargota.es/wp-content/uploads/2023/03/BANDO-CONTRATACION-PEON.pdf';
const BANDO_HASH='46aee18d2442cbb92c3617b1caefcf4b8fe1d3a775a28b3c41c057d4f1c929c0';

export function parseBargotaPeon2023(html:string,pdf:string,sha256:string,now:string):Call{
  const $=load(html),article=$('article').first();
  const title=clean(article.find('h1').first().text());
  const links=article.find('a[href]').map((_,node)=>new URL($(node).attr('href')!,PAGE).href).get();
  const text=clean(pdf);
  if(title!=='Bando Contratación de Peon'||!links.includes(BANDO)||sha256!==BANDO_HASH
    ||!text.includes('COMISIÓN GESTORA DEL AYUNTAMIENTO DE BARGOTA')
    ||!text.includes('CONTRATACIÓN DE UN PEÓN DE SERVICIOS MÚLTIPLES, DURANTE 6 MESES')
    ||!text.includes('20 HORAS SEMANALES')
    ||!text.includes('PARA EL 31 MARZO')
    ||!text.includes('VIERNES 14 de abril a las 14,00 horas')
    ||!text.includes('Bargota a 10 de marzo de 2023'))
    throw new Error('Bargota 2023: municipal bando needs review');

  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'2023-peon-servicios-multiples');
  call.title='Peón de servicios múltiples · contratación temporal 2023';
  call.organization='Ayuntamiento de Bargota';call.location='Bargota';call.province='Navarra';
  call.category='Servicios';call.places=1;
  call.educationText='El bando no especifica una titulación académica.';call.acceptedQualifications=[];
  call.language=null;call.languageStatus='unknown';call.topics=[];call.syllabusUrl=null;
  call.requirements=['Inscripción como demandante de empleo en la Agencia de Empleo de Estella, categoría de peón, para el 31/03/2023.','No haber sido contratado por el Ayuntamiento de Bargota en convocatoria análoga durante tres meses o más en el año anterior.'];
  call.deadline='2023-04-14';call.status='Cerrada';
  call.description='Bando municipal fechado el 10/03/2023: una contratación temporal de peón de servicios múltiples durante seis meses, 20 horas semanales. El Servicio Navarro de Empleo realizaría el sondeo el 03/04/2023; el currículum debía presentarse en la Secretaría municipal hasta el 14/04/2023 a las 14:00. No publica titulación académica ni temario. Solo se cubre este bando histórico.';
  call.documents=[{title:'Ayuntamiento de Bargota · bando de contratación de peón 2023',url:BANDO,kind:'bases',checkedAt:now,sha256:BANDO_HASH}];
  call.sourceHash=hash(html+sha256);
  return callSchema.parse(call);
}

export async function scrapeBargotaPeon2023(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(PAGE),document=await pdfText(client,BANDO);
  return [parseBargotaPeon2023(html,document.text,document.sha256,now)];
}
