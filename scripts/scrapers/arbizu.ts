import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

export const ARBIZU_CALL='https://www.arbizu.eus/eu/aisialdiko-begiraleak-2025-2026-gaztetxokorako-kontratatzeko-deialdia';
const documentPath='/files/documents/2025/1049e32fa0b077a451499a6d5184f99daisialdiko-begiraleak-2025pdf.pdf';

export function parseArbizuPage(html:string):string{
  const $=load(html);
  const title='AISIALDIKO BEGIRALEAK 2025-2026 GAZTETXOKORAKO KONTRATATZEKO DEIALDIA';
  if(!$('h1').toArray().some(node=>clean($(node).text())===title))throw new Error('Arbizuko deialdiaren izenburua aldatu da');
  const links=$('a[href]').toArray().filter(node=>new URL($(node).attr('href')!,ARBIZU_CALL).pathname===documentPath);
  if(links.length!==1)throw new Error('Arbizuko deialdiaren agiria ez da identifikatu');
  const url=new URL($(links[0]).attr('href')!,ARBIZU_CALL);
  if(!['http:','https:'].includes(url.protocol)||url.hostname!=='www.arbizu.eus'||url.search)
    throw new Error('Arbizuko agiriaren esteka aldatu da');
  url.protocol='https:'; // The municipal page publishes an HTTP link; use HTTPS directly.
  return url.href;
}

export function parseArbizuDocument(text:string,documentUrl:string,documentHash:string,now:string):Call{
  const body=clean(text);
  for(const evidence of [
    'AISIALDIKO BEGIRALEAK 2025-2026 GAZTETXOKORAKO KONTRATATZEKO DEIALDIA',
    'Arbizuko Udalak Askalats-ekin batera aisialdiko 2 monitore kontratatzeko deialdia egiten du',
    'Batxilergoa edota Lanbide Heziketako erdi-mailako titulua izatea',
    'C1 Euskara maila',
    'Azaroaren 11a baino lehen'
  ])if(!body.includes(evidence))throw new Error(`Arbizuko agiria aldatu da (${evidence})`);
  if(documentUrl!=='https://www.arbizu.eus'+documentPath)throw new Error('Arbizuko agiriaren URL okerra');
  const call=baseCall('arbizu',ARBIZU_CALL,now,'Navarra');
  call.id=stableId('arbizu','2025-2026-gaztetxoko-begiraleak');
  call.title='Gaztetxokoko aisialdiko begiraleak · 2025–2026';
  call.organization='Ayuntamiento de Arbizu';call.location='Arbizu';call.province='Navarra';
  call.category='Educación';call.places=2;
  call.educationText='Batxilergoa edo Lanbide Heziketako erdi-mailako titulua.';
  call.acceptedQualifications=['bachiller','fp-medio'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.requirements=['18 urte edukitzea.',call.educationText,'C1 euskara, titulu edo azterketa bidez egiaztatua.'];
  call.status='Cerrada';call.deadline=null;call.topics=[];call.syllabusUrl=null;
  call.description='2025–2026 ikasturterako bi aisialdiko begirale, Udalak Askalatsekin batera deituak. Begirale titulua eta hezkuntza, hezkidetza edo berdintasun ikasketak baloratzen dira. Agiriak azaroaren 11 baino lehen izena emateko dio, urtea zehaztu gabe; ez da amaiera-data absoluturik kalkulatzen.';
  call.sourceHash=hash(documentHash);
  call.documents=[{title:'Gaztetxokoko begiraleen udal-deialdia · 2025–2026',url:documentUrl,kind:'bases',checkedAt:now,sha256:documentHash}];
  return callSchema.parse(call);
}

export async function scrapeArbizu(client:OfficialClient,now:string):Promise<Call[]>{
  const documentUrl=parseArbizuPage(await client.text(ARBIZU_CALL));
  const document=await pdfText(client,documentUrl);
  return [parseArbizuDocument(document.text,documentUrl,document.sha256,now)];
}
