import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='urt-recruitment-2024';
export const NOTICES=[
  {page:'https://www.urt.fr/urt-agent-administratif-polyvalent-19-03-2024/',pdf:'https://www.urt.fr/wp-content/uploads/2024/02/URT-agent-administratif-20240319.pdf',sha256:'02e7f8ca11ad94985db0e0de59892329432ff8893ea1e1eae03a79cd471037bd',heading:'UN AGENT ADMINISTRATIF POLYVALENT (H/F)',title:'Agent administratif polyvalent · 2024',category:'Administración' as const,education:'Aucun diplôme obligatoire précisé dans l’avis.',requirements:[] as string[],description:'Recrutement municipal en CDD de trois mois, à 30 heures par semaine, pour un accroissement temporaire d’activité. Avis du CDG 64 publié par Urt; candidatures à déposer via le CDG 64 avant le 19 mars 2024 à 8 heures. Le délai est clos. L’avis ne publie pas de programme d’examen.'},
  {page:'https://www.urt.fr/urt-agent-technique-polyvalent-19-03-2024/',pdf:'https://www.urt.fr/wp-content/uploads/2024/02/URT-agent-technique-20240319.pdf',sha256:'356c9356c01568b309762393ca17fd78efeb13cc8a353386439644d066ea2b44',heading:'UN AGENT TECHNIQUE POLYVALENT (H/F)',title:'Agent technique polyvalent · 2024',category:'Servicios' as const,education:'Diplôme ou qualification diplômante relative aux métiers des espaces verts (CAP/BEP, Bac pro).',requirements:['Permis B exigé.','CACES R482 catégorie A exigé.'],description:'Recrutement municipal à temps complet, ouvert aux contractuels. Avis du CDG 64 publié par Urt; candidatures à déposer via le CDG 64 avant le 19 mars 2024 à 8 heures. Permis C et CACES R486 catégorie B appréciés, sans être exigés. Le délai est clos et aucun programme d’examen n’est publié.'},
];

export function parseUrtRecruitment(pages:string[],pdfs:{text:string;sha256:string}[],now:string):Call[]{
  if(pages.length!==NOTICES.length||pdfs.length!==NOTICES.length)throw new Error('Urt: avis incomplets');
  return NOTICES.map((notice,index)=>{
    const $=load(pages[index]);
    const linked=$('a[href]').toArray().some(node=>{
      try{return new URL($(node).attr('href')!,notice.page).pathname===new URL(notice.pdf).pathname;}
      catch{return false;}
    });
    const content=clean(pdfs[index].text);
    if(!linked||!clean($('body').text()).includes('URT – Agent')
      ||pdfs[index].sha256!==notice.sha256
      ||!content.includes('LA COMMUNE D’URT')
      ||!content.includes(notice.heading)
      ||!content.includes('Date limite de dépôt des candidatures : le 19 MARS 2024, à 8 heures.')
      ||!content.includes('www.cdg-64.fr/acces-a-lemploi-'))
      throw new Error('Urt: avis officiel modifié ou lien absent ('+notice.title+')');
    if(index===1&&(!content.includes('Permis B exigé et CACES R482 cat A')
      ||!content.includes('Formation : diplôme ou qualification diplômante relative aux métiers liés aux espaces verts')))
      throw new Error('Urt: profil technique modifié');
    const call=baseCall(SOURCE,notice.page,now,'País Vasco francés');
    call.id=stableId(SOURCE,notice.pdf);call.title=notice.title;
    call.organization='Commune d’Urt';call.location='Urt';call.province='Lapurdi';
    call.category=notice.category;call.group='Sin clasificar';call.places=1;
    call.educationText=notice.education;call.requirements=notice.requirements;
    call.deadline='2024-03-19';call.status='Cerrada';call.description=notice.description;
    call.documents=[{title:'Urt · avis de recrutement '+notice.title,url:notice.pdf,kind:'guia',checkedAt:now,sha256:notice.sha256}];
    call.sourceHash=hash(pages[index]+notice.sha256);
    return callSchema.parse(call);
  });
}

export async function scrapeUrtRecruitment(client:OfficialClient,now:string):Promise<Call[]>{
  const pages:string[]=[],pdfs:{text:string;sha256:string}[]=[];
  for(const notice of NOTICES){
    pages.push(await client.text(notice.page));
    pdfs.push(await pdfText(client,notice.pdf));
  }
  return parseUrtRecruitment(pages,pdfs,now);
}
