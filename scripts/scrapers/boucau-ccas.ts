import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='boucau-ccas';
export const PAGE='https://www.boucau.fr/ma-mairie/la-mairie/boucau-recrute/';
const months:Record<string,string>={janvier:'01',février:'02',mars:'03',avril:'04',mai:'05',juin:'06',juillet:'07',août:'08',septembre:'09',octobre:'10',novembre:'11',décembre:'12'};
export type Offer={url:string;title:string};

export function parseBoucauList(pageHtml:string):Offer[]{
  const $=load(pageHtml);
  if(clean($('h1').first().text())!=='Boucau recrute')throw new Error('Boucau recruitment page changed');
  const section=$('.wrap-more-links').filter((_,node)=>clean($(node).find('.more-links-title').text())==='Offres en cours');
  if(section.length!==1)throw new Error('Boucau current offers section changed');
  const offers=section.find('a.download[href]').map((_,node)=>{
    const a=$(node),url=new URL(a.attr('href')!,PAGE);
    if(url.hostname!=='www.boucau.fr'||!url.pathname.toLowerCase().endsWith('.pdf'))throw new Error('Unexpected Boucau offer link');
    a.find('.filesize,.filetype').remove();
    return {url:url.href,title:clean(a.text()).replace(/\s*[–-]\s*$/,'')};
  }).get();
  if(offers.length>30)throw new Error('Boucau offers list requires review');
  return offers;
}

export function parseBoucauOffer(offer:Offer,pdf:{text:string;sha256:string},now:string):Call{
  const body=clean(pdf.text);
  const municipal=/La Ville de BOUCAU.{0,30}Recrute/i.test(body);
  const ccas=/LE CENTRE COMMUNAL D[’']ACTION SOCIALE RECRUTE/i.test(body)&&/Lieu de travail\s*:\s*BOUCAU/i.test(body);
  if(!municipal&&!ccas)throw new Error(`Boucau employer unverified: ${offer.url}`);
  const call=baseCall(SOURCE,PAGE,now,'País Vasco francés');
  call.id=stableId(SOURCE,offer.url);
  call.title=offer.title.replace(/^(?:Ville de Boucau|Centre Communal d[’']Action Sociale)\s*[–-]\s*/i,'');
  call.organization=municipal?'Ville de Boucau':'Centre communal d’action sociale de Boucau';
  call.location='Boucau';call.province='Lapurdi';
  call.category=/accueil|administrative|urbanisme/i.test(call.title)?'Administración':'Servicios';
  call.group='Sin clasificar';call.places=null;
  const match=body.match(/Date limite de candidature\s*:\s*(\d{1,2})\s+(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\s+(20\d{2})/i);
  call.deadline=match?`${match[3]}-${months[match[2].toLowerCase()]}-${match[1].padStart(2,'0')}`:null;
  call.status=call.deadline&&call.deadline<now.slice(0,10)?'Cerrada':'En curso';
  call.educationText='Consulta la oferta oficial para los requisitos de acceso.';
  call.requirements=['Consulta la oferta oficial para los requisitos de acceso.'];
  call.description='Oferta publicada en la sección municipal «Offres en cours». Consulta el PDF oficial para las condiciones y la candidatura.';
  call.documents=[{title:`Oferta oficial · ${call.title}`,url:offer.url,kind:'bases',checkedAt:now,sha256:pdf.sha256}];
  call.sourceHash=hash(offer.url+pdf.sha256);
  return callSchema.parse(call);
}

export async function scrapeBoucauCcas(client:OfficialClient,now:string):Promise<Call[]>{
  const offers=parseBoucauList(await client.text(PAGE));
  const calls:Call[]=[];
  for(const offer of offers)calls.push(parseBoucauOffer(offer,await pdfText(client,offer.url),now));
  return calls;
}
