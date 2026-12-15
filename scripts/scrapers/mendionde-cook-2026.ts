import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='mendionde-cook-2026';
export const MENDIONDE_OFFER='https://mendionde.fr/offre-demploi-commune-de-mendionde/';
export const MENDIONDE_NOTICE='https://mendionde.fr/wp-content/uploads/2026/10/Offre-demploi-Chef-cuisinier-de-restauration-scolaire.pdf';
// The municipality's two-page PDF is a scan. Its content and deadline were
// reviewed visually; pdftotext returns no text, so any changed PDF needs review.
const NOTICE_SHA256='bf7d0a53141707d3bbc7a0766eaaa87283225c9d8e09f66c924c74eed79f8ea4';

export function parseMendiondeCook2026(html:string,pdfHash:string,now:string):Call {
  const $=load(html);
  const heading=clean($('h2').first().text());
  const linked=$('a[href]').toArray().some(node=>{
    const link=$(node),url=new URL(link.attr('href')!,MENDIONDE_OFFER);
    return url.href===MENDIONDE_NOTICE
      &&clean(link.text())==='Offre d’emploi – Chef cuisinier de restauration scolaire';
  });
  if(heading!=='Offre d’emploi – commune de Mendionde'||!linked||pdfHash!==NOTICE_SHA256)
    throw new Error('Mendionde municipal offer or reviewed PDF changed');

  const call=baseCall(SOURCE,MENDIONDE_OFFER,now,'País Vasco francés');
  call.id=stableId(SOURCE,MENDIONDE_NOTICE);
  call.title='Chef cuisinier de restauration scolaire · 2026';
  call.organization='Commune de Mendionde';call.location='Mendionde';call.province='Lapurdi';
  call.category='Servicios';call.places=1;call.deadline='2026-10-11';call.status='Cerrada';
  call.educationText='CAP Cuisine, CQP Cuisine ou titre professionnel « cuisinier » du ministère du travail, avec une solide expérience en cuisine traditionnelle ou collective (offre officielle vérifiée visuellement).';
  call.requirements=['Expérience solide en cuisine traditionnelle ou collective.','Langue basque souhaitée, non obligatoire.'];
  call.description='Offre municipale historique pour un chef cuisinier de restauration scolaire à 28 heures hebdomadaires annualisées, en CDI de droit privé. La notice fixe le dépôt des candidatures au 11 octobre 2026 via le CDG 64. Son PDF est un scan vérifié visuellement; il ne publie pas de programme d’examen. Cette offre est close.';
  call.documents=[{title:'Commune de Mendionde · offre d’emploi, octobre 2026',url:MENDIONDE_NOTICE,kind:'guia',checkedAt:now,sha256:pdfHash}];
  call.sourceHash=hash(html+pdfHash);
  return callSchema.parse(call);
}

export async function scrapeMendiondeCook2026(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(MENDIONDE_OFFER);
  const pdf=await client.get(MENDIONDE_NOTICE);
  if(!pdf.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Mendionde offer link is not a PDF');
  return [parseMendiondeCook2026(html,hash(pdf.body),now)];
}
