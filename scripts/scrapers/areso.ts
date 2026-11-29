import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

export const ARESO_CALL='https://areso.eus/idazkari-kontuhartzaile-lanpostua/';
const basesUrl='https://areso.eus/wp-content/uploads/2023/03/Bases-convocatoria-Secretaría-intervención.pdf';

export function parseAresoPage(html:string):string{
  const $=load(html);
  if(clean($('h1').first().text())!=='Idazkari-kontuhartzaile lanpostua'
    ||!clean($('body').text()).includes('Aresoko Udalak idazkari-kontuhartzaile lanpostua betetzeko deialdia egin du.'))
    throw new Error('Aresoko deialdiaren orria aldatu da');
  const links=$('a[href]').toArray().filter(node=>clean($(node).text())==='OINARRIAK');
  if(links.length!==1)throw new Error('Aresoko oinarrien esteka ez da identifikatu');
  const url=new URL($(links[0]).attr('href')!,ARESO_CALL);
  if(url.href!==new URL(basesUrl).href)throw new Error('Aresoko oinarrien URL aldatu da');
  return decodeURI(url.href);
}

export function parseAresoBases(text:string,documentUrl:string,documentHash:string,now:string):Call{
  const body=clean(text);
  for(const evidence of [
    'PUESTO DE TRABAJO SECRETARIO-A/INTERVENTOR-A',
    'AYUNTAMIENTO DE ARESO',
    'Grado o Licenciatura en Derecho',
    'Grado o Licenciatura en Ciencias Políticas y de la Administración',
    'Licenciatura en Sociología',
    'título C1 (EGA o equivalente)',
    '17 de marzo y las 14 horas del 24 de marzo de 2023',
    'Desarrollo y valoración del proceso de selección: concurso-oposición.'
  ])if(!body.includes(evidence))throw new Error(`Aresoko 2023ko oinarriak aldatu dira (${evidence})`);
  if(documentUrl!==basesUrl)throw new Error('Aresoko oinarrien URL okerra');
  const call=baseCall('areso',ARESO_CALL,now,'Navarra');
  call.id=stableId('areso','2023-idazkari-kontuhartzaile-poltsa');
  call.title='Idazkari-kontuhartzaileen aldi baterako hautagai-zerrenda';
  call.organization='Ayuntamiento de Areso';call.location='Areso';call.province='Navarra';
  call.category='Administración';call.places=null;
  call.educationText='Zuzenbideko edo Politika eta Administrazio Zientzietako gradua edo lizentziatura; Soziologiako edo Politika Zientzietako eta Soziologiako lizentziatura; edo baliokidea.';
  call.acceptedQualifications=[];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.requirements=[call.educationText,'C1 euskara (EGA edo baliokidea).'];
  call.status='Cerrada';call.deadline='2023-03-24';call.topics=[];call.syllabusUrl=null;
  call.description='2023ko aldi baterako idazkari-kontuhartzaile zerrenda, oposizio-lehiaketa bidez. Eskabideak 2023-03-24ko 14:00ak arte; proba teoriko-praktiko bakarra. Oinarriek ez dute plaza kopururik edo gai-zerrendarik ematen.';
  call.sourceHash=hash(documentHash);
  call.documents=[{title:'Idazkari-kontuhartzaileen hautagai-zerrendaren oinarriak · 2023',url:documentUrl,kind:'bases',checkedAt:now,sha256:documentHash}];
  return callSchema.parse(call);
}

export async function scrapeAreso(client:OfficialClient,now:string):Promise<Call[]>{
  const documentUrl=parseAresoPage(await client.text(ARESO_CALL));
  const document=await pdfText(client,documentUrl);
  return [parseAresoBases(document.text,documentUrl,document.sha256,now)];
}
