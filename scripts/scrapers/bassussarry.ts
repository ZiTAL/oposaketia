import {load} from 'cheerio';
import {callSchema, type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean} from './shared';

const origin='https://www.bassussarry.fr';
const categories=['agenda','actualites'] as const;
const recruitment=/\b(?:emploi|recrut\w*|candidatur\w*)\b/i;

export function parseBassussarryArchive(html:string,category:string):{urls:string[];next:string|null}{
  const $=load(html);
  if(!$('main article').length||!new RegExp(category==='agenda'?'Agenda':'actualit', 'i').test(clean($('h1.archive-title').first().text())))throw new Error('Bassussarry archive structure changed');
  const urls:string[]=[];
  $('main article h1.entry-title a[href]').each((_,a)=>{
    if(!recruitment.test(clean($(a).text())))return;
    const url=new URL($(a).attr('href')!,origin);
    if(url.origin!==origin||url.search||url.hash)throw new Error('Unexpected Bassussarry notice URL');
    urls.push(url.href);
  });
  const older=$('a[href]').filter((_,a)=>/Articles plus anciens/i.test(clean($(a).text()))).first().attr('href');
  const next=older?new URL(older,origin):null;
  if(next&&(next.origin!==origin||!new RegExp(`^/category/${category}/page/\\d+/$`).test(next.pathname)))throw new Error('Unexpected Bassussarry pagination');
  return {urls,next:next?.href??null};
}

export function parseBassussarryNotice(html:string,url:string,now:string):Call|null{
  const $=load(html),article=$('main article').first();
  const title=clean(article.find('h1.entry-title').first().text()),body=clean(article.text());
  const municipal=/(?:mairie|commune|ville) de Bassussarry/i.test(body)||/cadre d.em(?:pl|p)ois de cat[eé]gorie A/i.test(body);
  if(!recruitment.test(title)||!municipal||!/\b(?:recrute|recherche|candidature|CV|d[eé]tachement)\b/i.test(body))return null;
  if(article.find('a[href*="emploi-territorial.fr/offre/"]').length)return null;
  const call=baseCall('bassussarry',url,now,'País Vasco francés');
  call.title=title;call.organization='Commune de Bassussarry';call.location='Bassussarry';call.province='Lapurdi';call.places=null;
  call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';call.requirements=[];
  call.description='Annonce de recrutement publiée par la commune de Bassussarry. Vérifier la période de candidature et les conditions sur le document officiel.';
  call.documents=[{title:'Annonce municipale',url,kind:'guia',checkedAt:now,sha256:hash(html)}];call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeBassussarry(client:OfficialClient,now:string):Promise<Call[]>{
  const urls=new Set<string>();
  for(const category of categories){
    let next:string|null=`${origin}/category/${category}/`,page=0;
    while(next&&page++<10){const result=parseBassussarryArchive(await client.text(next),category);result.urls.forEach(url=>urls.add(url));next=result.next;}
  }
  const calls:Call[]=[];
  for(const url of urls){
    const html=await client.text(url),call=parseBassussarryNotice(html,url,now);
    if(!call)continue;
    const $=load(html);
    for(const a of $('main article a[href$=".pdf"]').toArray()){
      const pdf=new URL($(a).attr('href')!,origin);
      if(pdf.hostname!=='www.bassussarry.fr'||!/\/wp-content\/uploads\/\d{4}\/\d{2}\/[^/]+\.pdf$/i.test(pdf.pathname))continue;
      pdf.protocol='https:';
      const result=await client.get(pdf.href);
      if(!/pdf/i.test(result.type)||!result.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Bassussarry notice PDF changed');
      call.documents.push({title:clean($(a).text())||'Avis officiel',url:pdf.href,kind:'guia',checkedAt:now,sha256:hash(result.body)});
    }
    calls.push(callSchema.parse(call));
  }
  return calls;
}
