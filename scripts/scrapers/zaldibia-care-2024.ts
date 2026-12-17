import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='zaldibia-care-2024';
export const PAGE='https://www.zaldibia.eus/eu/zaldibiako-udala/edukia/etxez-etxeko-langile-bat-kontratatzeko-deialdia';
export const BASES='https://www.zaldibia.eus/eztabaida/dokumentua/535';
const BASES_HASH='c848e6745a4255846d6d615ca70e49a1b9317ef0c39d6c7195187a696c4578cc';

export function parseZaldibiaCare2024(html:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const bases=clean(basesText);
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  if(!linked||!page.includes('Etxez etxeko langile bat kontratatzeko deialdia')
    ||!page.includes('2024-09-24')||!page.includes('Etxez Etxeko langilea OINARRIAK.pdf')
    ||basesHash!==BASES_HASH
    ||!bases.includes('Etxez Etxeko Laguntza Programaren baitan langile bat kontratatzeko oinarriak')
    ||!bases.includes('Zaldibiako udalerrian etxez etxeko zerbitzua emateko langile bat hautatzea')
    ||!bases.includes('12 hilabetekoa (luzagarria)')
    ||!bases.includes('2. Hizkuntza Eskakizuneko euskara maila (B2)'))
    throw new Error('Zaldibiako 2024ko etxez etxeko deialdia eta oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'home-care-worker-2024');
  call.title='Etxez etxeko langilea · 2024ko deialdia';
  call.organization='Ayuntamiento de Zaldibia';call.location='Zaldibia';call.province='Gipuzkoa';
  call.category='Servicios';call.group='Sin clasificar';call.places=1;
  call.educationText='Etxeko arreta soziosanitariorako lanbide kualifikazioa edo oinarrietan adierazitako profesionaltasun ziurtagiria.';
  call.acceptedQualifications=[];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.requirements=[call.educationText,'B2 euskara (2. hizkuntza-eskakizuna); titulurik gabeko hautagaientzat proba aurreikusia.','3.500 kg-tik beherako ibilgailuen gidabaimena eta ibilgailua erabilgarri izatea.'];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='2024ko aldi baterako etxez etxeko laguntzaile baten hautaketa; oinarriek 12 hilabeteko kontratua eta prozesua gainditzen dutenekin lan-poltsa eratzea aurreikusten dituzte. Lanbiden izena ematea eskatzen zuen udal-argitalpenak, baina ez da eskaera-epearen azken egun zehatzik egiaztatu. Ez da lan-poltsaren egungo indarraldirik egiaztatu. Deialdi historiko bakarra da; ez ditu udalaren beste deialdiak edo gaurko hutsuneak estaltzen.';
  call.documents=[{title:'Zaldibiako Udala · etxez etxeko langilearen 2024ko oinarriak',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(html+basesHash);
  return callSchema.parse(call);
}

export async function scrapeZaldibiaCare2024(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseZaldibiaCare2024(html,bases.text,bases.sha256,now)];
}
