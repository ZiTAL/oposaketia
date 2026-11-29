import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

export const BASABURUA_PAGE='https://basaburua.eus/2026/06/03/haur-eskolako-hezitzaile-lanposturako-deialdi-berria/';
export const BASABURUA_BASES='https://basaburua.eus/wp-content/uploads/2026/02/Oinarriak-euskara-2026-1.pdf';
export const BASABURUA_RESULT='https://basaburua.eus/wp-content/uploads/2026/06/Resolucion-No-85-de-03_06_2026-_Ebazpena-Haur-eskolako-hezitzaileen-ordezkapen-zerrenda_-SEGRA-129260.pdf';

export function parseBasaburuaEducators(page:string,bases:string,basesHash:string,result:string,now:string):Call{
  const $=load(page);
  const pageText=clean($('body').text());
  const body=clean(bases);
  const outcome=clean(result);
  const links=$('a[href]').toArray().map(node=>({label:clean($(node).text()),url:$(node).attr('href')}));
  if(!pageText.includes('Haur eskolako hezitzaile lanposturako ZERRENDA')
    ||!links.some(link=>link.label==='DEIALDIA'&&link.url===BASABURUA_BASES)
    ||!links.some(link=>link.label==='TTIKIENA HAUR ESKOLAKO HEZITZAILE LANPOSTURAKO ZERRENDAK.'&&link.url===BASABURUA_RESULT)
    ||!body.includes('Basaburuko Udal')||!body.includes('CIF P 3104900 J')
    ||!body.includes('Ttikiena haur-eskolarako euskara dakiten haur-hezitzaile lanpostua aldi baterako')
    ||!body.includes('Haur Hezkuntzako goi-mailako teknikariaren titulua')
    ||!body.includes('Haur Hezkuntzako maisu-lanbidean aritzeko gaitzen duen gradu-titulua')
    ||!body.includes('C1 menderatze-mailako euskararen ezagutza')
    ||!body.includes('15 egun naturaleko epean')
    ||!outcome.includes('Basaburuko Udala')||!outcome.includes('2026/06/03')
    ||!outcome.includes('TTIKIENA HAUR ESKOLAKO HEZITZAILE LANPOSTURAKO'))
    throw new Error('Basaburuko hezitzaileen deialdia, oinarriak edo emaitza aldatu dira');

  const topicSection=bases.split(/II\. eranskina\. Gai-zerrenda/i)[1]?.split('\f')[0];
  const topics=topicSection?.split(/\n\s*(?=\d{1,2}\.\s)/).map(part=>clean(part)).filter(part=>/^\d{1,2}\.\s/.test(part))??[];
  if(topics.length!==15||topics.some((topic,i)=>!topic.startsWith(`${i+1}. `)))
    throw new Error('Basaburuko 15 gaiak ezin dira egiaztatu');

  const call=baseCall('basaburua-educators-2026',BASABURUA_PAGE,now,'Navarra');
  call.id=stableId('basaburua-educators-2026','ttikiena-educator-list');
  call.title='Ttikiena haur-eskolako hezitzaileen aldi baterako zerrenda';
  call.organization='Ayuntamiento de Basaburua';call.location='Basaburua';call.province='Navarra';
  call.category='Educación';call.group='C';call.places=null;
  call.educationText='Haur Hezkuntzako goi-mailako teknikaria, Haur Hezkuntzako irakasle gradua, Haur Hezkuntzako maisu titulua edo baliokidea.';
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Euskara C1.'];
  call.deadline=null;call.status='Cerrada';
  call.description='2026ko Ttikiena haur-eskolako hezitzaileen aldi baterako kontratazio-zerrenda. Oinarriek argitalpenaren ondoko 15 egun natural ematen dituzte, baina ez da amaiera-data absoluturik ondorioztatzen. Udalak 2026-06-03an zerrendaren emaitza argitaratu zuen.';
  call.topics=topics;call.syllabusUrl=BASABURUA_BASES;call.sourceHash=hash(page+basesHash+result);
  call.documents=[{title:'Ttikiena haur-hezitzaileen deialdia, oinarriak eta 15 gaiak',url:BASABURUA_BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  return callSchema.parse(call);
}

export async function scrapeBasaburuaEducators2026(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(BASABURUA_PAGE);
  const bases=await pdfText(client,BASABURUA_BASES);
  const result=await pdfText(client,BASABURUA_RESULT);
  return [parseBasaburuaEducators(page,bases.text,bases.sha256,result.text,now)];
}
