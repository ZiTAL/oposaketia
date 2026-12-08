import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='lekeitio-works-head-2021';
export const PAGE='https://www.euskadi.eus/web01-sedeep/eu/contenidos/empleo_publico/lekeitio_jefe_obra/eu_def/index.shtml';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/lekeitio_jefe_obra/eu_def/Oinarriak_Lekeitio_Jef.obra.pdf';
const BASES_HASH='99f5c7673d8b01c416b911c90c97db5e2767c661c574e0bcada082abc90a5007';

export function parseLekeitioWorksHead2021(html:string,text:string,sha256:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(text);
  if(!linked||!page.includes('Lekeitioko Udala')||!page.includes('Kaleko Lanak burua')
    ||!page.includes('2021/06/29 - 2021/07/26')||sha256!==BASES_HASH
    ||!bases.includes('BAO-2021a116-(II-2332)')
    ||!bases.includes('Lekeitioko Udala')||!bases.includes('C-1.')
    ||!bases.includes('Lanbide Heziketa')||!bases.includes('GAI KOMUNAK'))
    throw new Error('Lekeitioko 2021eko Kaleko Lanak buruaren deialdia berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'works-head-2021');
  call.title='Kaleko Lanak burua';
  call.organization='Ayuntamiento de Lekeitio';call.location='Lekeitio';call.province='Bizkaia';
  call.category='Servicios';call.group='C1';call.places=1;
  call.educationText='Lehen edo Erdi Mailako Lanbide Heziketa, oinarrietan zehaztutako arloetan; oinarriek unibertsitate-titulazio alternatiboak ere zerrendatzen dituzte.';
  call.acceptedQualifications=['fp-medio'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Euskararen 2. Hizkuntza Eskakizuna edo baliokidea.'];
  call.deadline='2021-07-26';call.status='Cerrada';call.syllabusUrl=BASES;
  call.description='Lan-kontratu finkoko plaza bat, lehiaketa-oposizioz. Euskadiko fitxak 2021/06/29–2021/07/26ko eskabide-epea ematen du; BAO 116/2021eko oinarriek 40 gai jasotzen dituzte. Gainditu baina plaza lortzen ez dutenentzat lan-poltsa aurreikusten da; haren gaurko indarraldia ez dago egiaztatuta. Prozesu historiko itxia; ez ditu udalaren beste deialdiak edo egungo hutsuneak estaltzen.';
  call.documents=[{title:'BAO 116/2021 · deialdia, oinarriak eta gai-zerrenda (II-2332)',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(sha256);
  return callSchema.parse(call);
}

export async function scrapeLekeitioWorksHead2021(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseLekeitioWorksHead2021(html,bases.text,bases.sha256,now)];
}
