import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='boucau-ccas';
export const PAGE='https://www.boucau.fr/ma-mairie/la-mairie/boucau-recrute/';
export const OFFERS=[
  {url:'https://www.boucau.fr/wp-content/uploads/2026/11/Offre-Aide-a-domicile-28H-CDD-1.pdf',title:'Aide à domicile',heading:'AIDE A DOMICILE (H/F)'},
  {url:'https://www.boucau.fr/wp-content/uploads/2026/11/Offre-Aide-a-domicile-et-agent-de-portage-de-repas-28H-CDD-1.pdf',title:'Aide à domicile et agent de portage de repas',heading:'AIDE A DOMICILE ET AGENT DE PORTAGE DE REPAS (H/F)'},
] as const;

export function parseBoucauCcas(pageHtml:string,documents:readonly {text:string;sha256:string}[],now:string):Call[] {
  const $=load(pageHtml);
  if(clean($('h1').first().text())!=='Boucau recrute'||documents.length!==OFFERS.length)throw new Error('Boucau recruitment page changed');
  const section=$('.wrap-more-links').filter((_,node)=>clean($(node).find('.more-links-title').text())==='Offres en cours');
  if(section.length!==1)throw new Error('Boucau current offers section changed');
  const urls=section.find('a.download[href]').map((_,node)=>new URL($(node).attr('href')!,PAGE).href).get();
  if(urls.length!==OFFERS.length||urls.some((url,index)=>url!==OFFERS[index].url))throw new Error('Boucau offers require review');
  return OFFERS.map((offer,index)=>{
    const pdf=documents[index],body=clean(pdf.text);
    if(!body.includes('LE CENTRE COMMUNAL D’ACTION SOCIALE RECRUTE')
      ||!body.includes(offer.heading)
      ||!body.includes('Lieu de travail : BOUCAU')
      ||!body.includes('Type de contrat : CDD de 1 mois renouvelable')
      ||!body.includes('Durée de travail : 28h hebdomadaire')
      ||!body.includes('Avoir le permis B et être véhiculé')
      ||!body.includes('rh.ccas@boucau.fr'))throw new Error(`Boucau official PDF changed: ${offer.url}`);
    const call=baseCall(SOURCE,PAGE,now,'País Vasco francés');
    call.id=stableId(SOURCE,offer.url);call.title=offer.title;
    call.organization='Centre communal d’action sociale de Boucau';
    call.location='Boucau';call.province='Lapurdi';call.category='Servicios';call.group='C';
    call.places=null;call.deadline=null;call.status='En curso';
    call.educationText='Qualification d’auxiliaire de vie sociale ou équivalente souhaitée, sans être indiquée comme obligatoire.';
    call.requirements=['Permis B et véhicule indispensables.'];
    call.description='Offre de CDD d’un mois renouvelable, 28 heures hebdomadaires, affichée dans les offres en cours du site municipal. Candidature par CV auprès du CCAS. Le document ne publie ni date limite de candidature ni programme d’examen.';
    call.documents=[{title:`Offre officielle · ${offer.title}`,url:offer.url,kind:'bases',checkedAt:now,sha256:pdf.sha256}];
    call.sourceHash=hash(pageHtml+pdf.sha256);
    return callSchema.parse(call);
  });
}

export async function scrapeBoucauCcas(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(PAGE);
  const documents=[];
  for(const offer of OFFERS)documents.push(await pdfText(client,offer.url));
  return parseBoucauCcas(page,documents,now);
}
