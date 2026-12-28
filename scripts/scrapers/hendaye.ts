import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,stableId} from './shared';

export const HENDAYE_EMPLOYMENT='https://www.hendaye.fr/fr/mairie-services/services-municipaux/hendaye-recrute/';
const origin='https://www.hendaye.fr';
const months:Record<string,string>={
  janvier:'01',fevrier:'02',mars:'03',avril:'04',mai:'05',juin:'06',
  juillet:'07',aout:'08',septembre:'09',octobre:'10',novembre:'11',decembre:'12',
};
const otherRecruiter=/(?:communaute\s+d['’]?agglomeration\s+pays\s+basque|euskal\s+hirigune\s+elkargoa|communaute-paysbasque\.fr|\bcapb\b|bil\s+ta\s+garbi|laguntza\s+etxerat)/i;
const recruitment=/\b(?:recrute(?:nt|e|es)?|recrutement|recruter|candidature(?:s)?|saisonnier(?:s|e|es)?|recenseur(?:s)?|handiplage|surveillance\s+de\s+la\s+voie\s+publique)\b/i;

export type HendayeOffer={url:string;label:string};

function validDate(year:string,month:string,day:string):string|null{
  const date=`${year}-${month}-${day.padStart(2,'0')}`;
  const parsed=new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===date?date:null;
}

export function deadlineFrom(body:string):string|null{
  const normalized=normalize(body).replace(/[’']/g,"'").replace(/\s+/g,' ');
  const cue=/(?:date\s+limite|au\s+plus\s+tard|avant\s+le|jusqu['’]?au|a\s+adresser|depot\s+des\s+candidatures?|candidatures?\b)/i;
  const dates=new Set<string>();
  for(const match of normalized.matchAll(/\b(\d{1,2})\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\s+(20\d{2})\b/gi)){
    const before=normalized.slice(Math.max(0,(match.index??0)-160),match.index??0);
    if(!cue.test(before.split(/[.;]/).pop()??before))continue;
    const date=validDate(match[3],months[match[2].toLowerCase()],match[1]);
    if(date)dates.add(date);
  }
  for(const match of normalized.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(20\d{2})\b/g)){
    const before=normalized.slice(Math.max(0,(match.index??0)-160),match.index??0);
    if(!cue.test(before.split(/[.;]/).pop()??before))continue;
    const date=validDate(match[3],match[2].padStart(2,'0'),match[1]);
    if(date)dates.add(date);
  }
  return dates.size===1?[...dates][0]:null;
}

function ownUrl(value:string,base=HENDAYE_EMPLOYMENT):URL{
  const url=new URL(value,base);
  if(url.origin!==origin||url.username||url.password||url.port||url.protocol!=='https:')throw new Error('Unexpected Hendaye URL');
  return url;
}

function officialPdf(raw:string,base:string):URL|null{
  try{
    const url=ownUrl(raw,base);
    url.hash='';
    if(!/\.pdf$/i.test(url.pathname))return null;
    return url;
  }catch{return null;}
}

export function parseHendayeListing(html:string):HendayeOffer[]{
  const $=load(html);
  if(clean($('article h1.entry-title').first().text())!=='Hendaye recrute')throw new Error('Hendaye recruitment page changed');
  const content=$('article .entry-content').first();
  if(!content.length)throw new Error('Hendaye recruitment page changed');
  const sections=new Set(["offres d'emploi",'recrutements saisonniers']);
  const found=new Set<string>();
  const offers:HendayeOffer[]=[];
  content.find('h2').each((_,heading)=>{
    const name=normalize(clean($(heading).text())).replace(/[’']/g,"'");
    if(!sections.has(name))return;
    found.add(name);
    $(heading).nextUntil('h2').find('a[href]').each((_,anchor)=>{
      const raw=$(anchor).attr('href')??'';
      let url:URL;
      try{url=ownUrl(raw);}catch{return;}
      url.hash='';
      if(url.search)return;
      if(!url.pathname.startsWith('/fr/')&&!url.pathname.startsWith('/eu/'))return;
      if(/\/documents-divers\/offre-hebergement-saisonniers\/$/.test(url.pathname))return;
      const label=clean($(anchor).text());
      if(!label||offers.some(offer=>offer.url===url.href))return;
      offers.push({url:url.href,label});
    });
  });
  if(found.size!==sections.size)throw new Error('Hendaye recruitment sections changed');
  if(!offers.length||offers.length>30)throw new Error('Hendaye recruitment listing requires review');
  return offers;
}

export function parseHendayeNotice(html:string,url:string,now:string):Call|null{
  const $=load(html);
  const title=clean($('article h1.entry-title').first().text()||$('h1').first().text());
  const content=$('article .entry-content').first();
  if(!title||!content.length)return null;
  const body=clean(content.text());
  if(!body)return null;
  const text=normalize(`${title} ${body}`).replace(/[’']/g,"'");
  if(/\b(?:ccas|ehpad|haizpean)\b/.test(text))return null;
  if(/\bservice\s+civique\b/.test(text))return null;
  if(!recruitment.test(text))return null;
  if(content.find('a[href*="emploi-territorial.fr/offre/"]').length)return null;
  if(otherRecruiter.test(text))return null;
  const explicitMunicipal=/(?:commune|ville|mairie|municipalite)\s+(?:de\s+|d'?\s*)hendaye\b/.test(text);
  const municipalService=/\b(?:mairie|services?\s+municipaux?|arretes?\s+municipaux?|collectivite|service\s+public)\b/.test(text);
  const source=ownUrl(url);
  source.hash='';
  if(!explicitMunicipal&&!(municipalService&&/\/hendaye-recrute\//.test(source.pathname)))return null;
  if(source.search)throw new Error('Unexpected Hendaye notice URL');
  const deadline=deadlineFrom(body);
  const call=baseCall('hendaye',source.href,now,'País Vasco francés');
  call.id=stableId('hendaye',source.href);
  call.title=title;
  call.organization='Commune d’Hendaye';
  call.location='Hendaye';
  call.province='Lapurdi';
  call.category=categoryFor(title);
  call.places=null;
  call.deadline=deadline;
  call.status=deadline?(deadline<now.slice(0,10)?'Cerrada':'Abierta'):'Pendiente de confirmar';
  call.educationText='Consulter l’annonce municipale pour les conditions de candidature.';
  call.requirements=[];
  call.description='Annonce de recrutement publiée sur la page officielle « Hendaye recrute » de la commune d’Hendaye. Vérifier les conditions, la procédure et l’échéance sur la page et les documents officiels liés. Aucun programme d’examen distinct n’a été vérifié.';
  call.documents=[{title:'Annonce municipale',url:source.href,kind:'guia',checkedAt:now,sha256:hash(html)}];
  content.find('a[href]').each((_,anchor)=>{
    const a=$(anchor);
    const pdf=officialPdf(a.attr('href')??'',source.href);
    if(!pdf||call.documents.some(item=>item.url===pdf.href))return;
    call.documents.push({title:clean(a.text())||'Document officiel',url:pdf.href,kind:'guia',checkedAt:null,sha256:null});
  });
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeHendaye(client:Pick<OfficialClient,'text'|'get'>,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const offers=parseHendayeListing(await client.text(HENDAYE_EMPLOYMENT));
  const calls:Call[]=[];
  for(const offer of offers){
    const html=await client.text(offer.url);
    const call=parseHendayeNotice(html,offer.url,now);
    if(!call)continue;
    for(const doc of call.documents){
      if(doc.sha256!==null)continue;
      try{
        const result=await client.get(doc.url);
        if(!/pdf/i.test(result.type)||!result.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Hendaye notice PDF changed');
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
