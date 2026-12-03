import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

export const SMBAM_POST='https://smbam.fr/le-smbam-recrute/';
export const SMBAM_NOTICE='https://smbam.fr/wp-content/uploads/2025/10/PUBLICITE-RECRUTEMENT.pdf';

export function parseSmbamPost(html:string):string{
 const $=load(html);
 const article=$('article').first();
 const text=clean(article.text());
 const documents=article.find('a[href]').toArray().filter(node=>clean($(node).text())==='PUBLICITE RECRUTEMENT').map(node=>new URL($(node).attr('href')!,SMBAM_POST).href);
 if(!/LE SMBAM RECRUTE/.test(text)||!/agent technique chargé de l’entretien des espaces naturels en bord de rivière et des ouvrages hydrauliques/i.test(text)||documents.length!==1||documents[0]!==SMBAM_NOTICE)
  throw new Error('SMBAM recruitment post or its official notice changed');
 return hash(html);
}

export function parseSmbamNotice(text:string,now:string,postHash:string,pdfHash:string):Call{
 const normalized=clean(text);
 if(!normalized.includes('Syndicat Mixte du Bas Adour Maritime')
  ||!/recrute un agent technique chargé de l’entretien des\s+espaces naturels en bord de rivière et des ouvrages\s+hydrauliques/i.test(text)
  ||!/embauche à Guiche et déplacements sur tout le territoire du\s+syndicat/i.test(text)
  ||!/Poste à pourvoir\s*:\s*du 1er janvier 2026 au 30 juin 2026/i.test(text)
  ||!/Date limite de candidature\s*:\s*20 novembre 2025/i.test(text)
  ||!/Type de l’emploi\s*:\s*CDD de 6 mois/i.test(text)
  ||!/Être titulaire du permis de conduire B indispensable/i.test(text))
  throw new Error('SMBAM notice identity, dates, or mandatory driving licence changed');
 const call=baseCall('smbam',SMBAM_POST,now,'País Vasco francés');
 call.id=stableId('smbam','2025-10-agent-technique-2026-01');
 call.title='Agent technique chargé de l’entretien des espaces naturels en bord de rivière et des ouvrages hydrauliques';
 call.organization='Syndicat Mixte du Bas Adour Maritime';
 call.location='Guiche (déplacements de Dax à Bayonne)';
 call.province=null;
 call.category='Servicios';call.group='Adjoint technique';call.places=1;
 call.educationText='Aucun diplôme minimum indiqué dans l’avis officiel.';
 call.acceptedQualifications=[];
 call.requirements=['Permis de conduire B indispensable.'];
 call.deadline='2025-11-20';call.status='Cerrada';
 call.description='CDD de six mois, du 1er janvier au 30 juin 2026, à 35 heures par semaine. Embauche à Guiche avec déplacements sur le territoire du syndicat, de Dax à Bayonne. Les permis PL et BE, le CACES R482 catégorie E et le permis bateau sont appréciés, sans être des conditions obligatoires. L’avis ne publie pas de programme d’examen.';
 call.sourceHash=hash(postHash+pdfHash);
 call.documents=[{title:'Publicité de recrutement · agent technique (2025)',url:SMBAM_NOTICE,kind:'bases',checkedAt:now,sha256:pdfHash}];
 return callSchema.parse(call);
}

export async function scrapeSmbam(client:OfficialClient,now:string):Promise<Call[]>{
 const postHash=parseSmbamPost(await client.text(SMBAM_POST));
 const pdf=await pdfText(client,SMBAM_NOTICE);
 return [parseSmbamNotice(pdf.text,now,postHash,pdf.sha256)];
}
