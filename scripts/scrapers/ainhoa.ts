import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean} from './shared';

export const AINHOA_SEARCH='https://www.ainhoa.fr/recherche/emploi';
export const AINHOA_BASQUE_SEARCH='https://herria.ainhoa.fr/recherche/enplegu';
const AINHOA_ORIGINS=['https://www.ainhoa.fr','https://herria.ainhoa.fr'] as const;
export const AINHOA_SEARCHES=[
  {origin:'https://www.ainhoa.fr',terms:['emploi','recrutement','recrute','candidature','candidatures','poste','saisonnier','saisonniers','civique']},
  {origin:'https://herria.ainhoa.fr',terms:['enplegu','eskaintza','kontratazio','deialdi','zibiko','sasoin','sasoiko','langile','irakasle','lan']},
] as const;
const recruitmentTitle=/\b(?:emplois?|recrut\w*|candidatur\w*|postes?|stages?|stagiaires?|saisonniers?|services?\s+civiques?|lan[\s-]*eskaintza\w*|enplegu\w*|deialdi\w*|kontratazio\w*|lanpostu\w*|langile\w*)\b/i;
const recruitmentBody=/\b(?:recrute(?:nt|e|es)?|recruter|recherche(?:nt)?|offres?\s+d['’]?\s*emploi|appel\s+a\s+candidatures?|candidatures?|postes?\s+(?:a|pourvoir)|stages?|stagiaires?|saisonniers?|bilatzen\s+(?:ari\s+da|du|ditu)|kontratatzen\s+(?:du|ditu)|lan[\s-]*eskaintza\w*|enplegu[\s-]*eskaintza\w*|deialdi\w*|lanpostu\w*)\b/i;
const municipalRecruiter=/(?:(?:commune|mairie|ville|municipalite)\s+d['’]?\s*ainhoa\b|\bainhoako\s+(?:herriko\s+etxe(?:a|ak)?|udal(?:a|ak)?|eskola|zerbitzu\s+zibikoa|langile|talde\s+teknikoa|irakasle))[^.]{0,180}\b(?:recrute(?:nt|e|es)?|recherche(?:nt)?|bilatzen\s+(?:ari\s+da|du|ditu)|bila\s+(?:dabil|dabiltza|dago)|kontratatzen\s+(?:du|ditu)|lance|organise|eskaintzen\s+du|argitaratu\s+du)\b/i;
const otherRecruiter=/(?:communaut[eé]\s+d['’]?agglomeration\s+pays\s+basque|euskal\s+hirigune\s+elkargoa|communaute-paysbasque\.fr|\bcapb\b)/i;
const months:Record<string,string>={
  janvier:'01',fevrier:'02',mars:'03',avril:'04',mai:'05',juin:'06',
  juillet:'07',aout:'08',septembre:'09',octobre:'10',novembre:'11',decembre:'12',
};
const basqueMonths:Record<string,string>={
  urtarrila:'01',otsaila:'02',martxoa:'03',apirila:'04',maiatza:'05',ekaina:'06',
  uztaila:'07',abuztua:'08',iraila:'09',urria:'10',azaroa:'11',abendua:'12',
};

function validDate(year:string,month:string,day:string):string|null{
  const date=`${year}-${month}-${day.padStart(2,'0')}`;
  const parsed=new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===date?date:null;
}

function deadlineFrom(body:string):string|null{
  const normalized=normalize(body).replace(/\s+/g,' ');
  const named=normalized.match(/(?:date\s+limite[^.:\d]{0,80}?[:.]?\s*(?:le\s+)?|au\s+plus\s+tard\s+le\s+|avant\s+le\s+|jusqu['’]?\s*au\s+)(\d{1,2})\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\s+(20\d{2})/i);
  if(named){
    const month=months[named[2].toLowerCase()];
    const date=validDate(named[3],month,named[1]);
    if(date)return date;
  }
  const numeric=normalized.match(/(?:date\s+limite[^.:\d]{0,80}?[:.]?\s*(?:le\s+)?|au\s+plus\s+tard\s+le\s+|avant\s+le\s+|jusqu['’]?\s*au\s+)(\d{1,2})\/(\d{1,2})\/(20\d{2})/i);
  if(numeric){
    const date=validDate(numeric[3],numeric[2].padStart(2,'0'),numeric[1]);
    if(date)return date;
  }
  const basque=normalized.match(/(20\d{2})ko\s+(urtarrila|otsaila|martxoa|apirila|maiatza|ekaina|uztaila|abuztua|iraila|urria|azaroa|abendua)[a-z]*\s+(\d{1,2})/i);
  if(basque){
    const context=normalized.slice(Math.max(0,basque.index!-80),basque.index!+basque[0].length+40);
    if(/\b(?:epea|epemuga|arte|baino\s+lehen|lehen\s+baino)\b/i.test(context))return validDate(basque[1],basqueMonths[basque[2].toLowerCase()],basque[3]);
  }
  return null;
}

function officialUrl(value:string,base?:string):URL{
  const url=new URL(value,base);
  if(!AINHOA_ORIGINS.includes(url.origin as typeof AINHOA_ORIGINS[number])||url.username||url.password||url.port||url.protocol!=='https:')throw new Error('Unexpected Ainhoa URL');
  return url;
}

function officialPdf(raw:string,base:string):URL|null{
  try{
    const url=officialUrl(raw,base);
    url.hash='';
    if(!/\.pdf$/i.test(url.pathname))return null;
    return url;
  }catch{return null;}
}

export function parseAinhoaSearch(html:string,origin:string,term:string,page:number):{urls:string[];pages:number}{
  if(!AINHOA_ORIGINS.includes(origin as typeof AINHOA_ORIGINS[number]))throw new Error('Unexpected Ainhoa origin');
  const $=load(html);
  const heading=clean($('h1').first().text());
  const expectedHeading=origin==='https://www.ainhoa.fr'?'Recherche':'Bilatu';
  if(heading!==expectedHeading||!/\d+\s+(?:résultats?|emaitz\w*)/i.test(clean($('main').text())))throw new Error('Ainhoa search structure changed');
  const urls:string[]=[];
  $('main article h2 a[href]').each((_,anchor)=>{
    const a=$(anchor);
    if(!recruitmentTitle.test(normalize(clean(a.text()))))return;
    const url=new URL(a.attr('href')!,origin);
    if(url.origin!==origin||url.search||url.hash||!/^\/[a-z0-9-]+$/.test(url.pathname))throw new Error('Unexpected Ainhoa notice URL');
    urls.push(url.href);
  });
  let pages=page;
  $('main nav a[href]').each((_,anchor)=>{
    const href=$(anchor).attr('href');
    if(!href)return;
    const url=new URL(href,origin);
    if(!url.pathname.startsWith(`/recherche/${term}`))return;
    if(url.origin!==origin)throw new Error('Unexpected Ainhoa pagination');
    const match=url.pathname.match(new RegExp(`^/recherche/${term}(?:/page_(\\d+))?$`));
    if(!match)throw new Error('Unexpected Ainhoa pagination');
    const value=match[1]?Number(match[1]):1;
    if(!Number.isInteger(value)||value<1)throw new Error('Invalid Ainhoa pagination');
    pages=Math.max(pages,value);
  });
  if(pages>50)throw new Error('Ainhoa search pagination too large');
  return {urls,pages};
}

export function parseAinhoaNotice(html:string,url:string,now:string):Call|null{
  if(!/\btype\s*=\s*["']article["']/i.test(html))return null;
  const $=load(html);
  const title=clean($('h1').first().text());
  const body=clean($('#description,#texte').text());
  if(!title||!body)return null;
  const text=normalize(`${title} ${body}`);
  if(!recruitmentTitle.test(normalize(title))||!recruitmentBody.test(text)||!municipalRecruiter.test(text))return null;
  if(otherRecruiter.test(text))return null;
  if($('main a[href*="emploi-territorial.fr/offre/"]').length)return null;
  const source=officialUrl(url);
  source.hash='';
  if(source.search)throw new Error('Unexpected Ainhoa notice URL');
  const call=baseCall('ainhoa',source.href,now,'País Vasco francés');
  call.title=title;
  call.organization='Commune d’Ainhoa';
  call.location='Ainhoa';
  call.province='Lapurdi';
  call.category=categoryFor(title);
  call.places=null;
  call.deadline=deadlineFrom(body);
  call.status=call.deadline?(call.deadline<now.slice(0,10)?'Cerrada':'Abierta'):'Pendiente de confirmar';
  call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';
  call.requirements=[];
  call.description='Annonce de recrutement publiée sur le site officiel de la commune d’Ainhoa (version française ou basque). Vérifier les conditions, la procédure et l’échéance sur la page et les documents officiels liés. Aucun programme d’examen distinct n’a été vérifié.';
  call.documents=[{title:'Annonce municipale',url:source.href,kind:'guia',checkedAt:now,sha256:hash(html)}];
  $('main a[href]').each((_,anchor)=>{
    const a=$(anchor);
    const pdf=officialPdf(a.attr('href')??'',source.href);
    if(!pdf||call.documents.some(item=>item.url===pdf.href))return;
    call.documents.push({title:clean(a.text())||'Document officiel',url:pdf.href,kind:'guia',checkedAt:null,sha256:null});
  });
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeAinhoa(client:Pick<OfficialClient,'text'|'get'>,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const urls=new Set<string>();
  for(const site of AINHOA_SEARCHES){
    for(const term of site.terms){
      let page=1,pages=1;
      do{
        const url=`${site.origin}/recherche/${term}${page>1?`/page_${page}`:''}`;
        const result=parseAinhoaSearch(await client.text(url),site.origin,term,page);
        for(const item of result.urls)urls.add(item);
        pages=result.pages;
        page++;
      }while(page<=pages);
    }
  }
  const calls:Call[]=[];
  for(const url of urls){
    const call=parseAinhoaNotice(await client.text(url),url,now);
    if(!call)continue;
    for(const doc of call.documents){
      if(doc.sha256!==null)continue;
      try{
        const result=await client.get(doc.url);
        if(!/pdf/i.test(result.type)||!result.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Ainhoa notice PDF changed');
        doc.checkedAt=now;
        doc.sha256=hash(result.body);
      }catch(error){
        warn(`${doc.url}: ${error instanceof Error?error.message:'PDF unavailable'}`);
        doc.checkedAt=now;
      }
    }
    call.documents=call.documents.filter(doc=>doc.sha256!==null);
    call.sourceHash=hash(`${call.sourceHash}:${call.documents.map(doc=>`${doc.url}:${doc.sha256??''}`).join(',')}`);
    calls.push(callSchema.parse(call));
  }
  return calls;
}
