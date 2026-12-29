import {load} from 'cheerio';
import {callSchema, type Call} from '../../src/lib/catalogue';
import {OfficialClient, hash} from './http';
import {baseCall, categoryFor, clean} from './shared';

export const GHT_LISTING='https://www.ght-navarrecotebasque.fr/nous-rejoindre/';
const origin=new URL(GHT_LISTING).origin;
const source='ght-navarre-cote-basque';

export type GhtVacancy={
  employer:string;
  employers:string[];
  category:string;
  title:string;
  url:string;
};

// The official GHT page groups member recruitment notices in accordion
// sections. Keep the published member name instead of attributing every
// notice to the GHT itself, and merge a document listed under two members.
export function parseGhtListing(html:string):GhtVacancy[]{
  const $=load(html);
  const sections=$('.foldable').toArray().filter(node=>$(node).find('.question').length>0&&$(node).find('.reponse').length>0);
  if(!sections.length)throw new Error('GHT recruitment page structure not recognized');
  const byUrl=new Map<string,GhtVacancy>();
  for(const node of sections){
    const section=$(node);
    const employer=clean(section.find('.question').first().text());
    if(!employer)throw new Error('GHT employer section missing');
    const response=section.find('.reponse').first();
    let category='';
    for(const element of response.find('h3, a').toArray()){
      const item=$(element);
      if(item.is('h3')){category=clean(item.text());continue;}
      const href=(item.attr('href')??'').trim();
      if(!href)continue;
      let url:URL;
      try{url=new URL(href,GHT_LISTING);}catch{throw new Error('Unexpected GHT vacancy URL');}
      if(!/\.pdf$/i.test(decodeURIComponent(url.pathname)))continue;
      if(url.origin!==origin||!url.pathname.startsWith('/wp-content/uploads/'))throw new Error('Unexpected GHT vacancy URL');
      url.hash='';
      const title=clean(item.text());
      if(!title)throw new Error('GHT vacancy title missing');
      const existing=byUrl.get(url.href);
      if(existing){
        if(existing.title!==title)throw new Error('GHT listing repeats a document with a different title');
        if(!existing.employers.includes(employer))existing.employers.push(employer);
        continue;
      }
      byUrl.set(url.href,{employer,employers:[employer],category,title,url:url.href});
    }
  }
  if(!byUrl.size)throw new Error('No GHT vacancies recognized');
  return [...byUrl.values()];
}

export function parseGhtCall(vacancy:GhtVacancy,now:string):Call{
  const employer=vacancy.employers.join(' / ');
  const call=baseCall(source,vacancy.url,now,'País Vasco francés');
  call.title=vacancy.title;
  call.organization=employer;
  call.location='Territoire Navarre Côte Basque';
  call.category=/personnel (?:médical|paramédical|soignant)/i.test(vacancy.category)?'Sanidad':/personnel administratif/i.test(vacancy.category)?'Administración':categoryFor(vacancy.title);
  call.status='Pendiente de confirmar';
  call.deadline=null;
  call.description=`Offre de recrutement publiée par ${employer} sur le portail officiel « Nous rejoindre » du GHT Navarre Côte Basque${vacancy.category?` (${vacancy.category})`:''}. Consulter la fiche officielle pour les conditions, le profil, les dates et les modalités de candidature.`;
  call.requirements=[`Consulter la fiche officielle de ${employer} pour les conditions, les dates et les modalités de candidature.`];
  call.documents=[{title:'Fiche de poste ou avis de vacance',url:vacancy.url,kind:'guia',checkedAt:null,sha256:null}];
  call.sourceHash=hash([employer,vacancy.category,vacancy.title,vacancy.url].join('\n'));
  return callSchema.parse(call);
}

export async function scrapeGhtNavarreCoteBasque(client:Pick<OfficialClient,'text'>,now:string):Promise<Call[]>{
  const vacancies=parseGhtListing(await client.text(GHT_LISTING));
  return vacancies.map(vacancy=>parseGhtCall(vacancy,now));
}
