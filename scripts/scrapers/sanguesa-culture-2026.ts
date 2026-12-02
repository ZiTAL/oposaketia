import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='sanguesa-culture-2026';
export const PAGE='https://www.sanguesa.es/noticias/oferta-de-empleo-temporal-para-apoyo-de-la-actividad-cultural-turistica-y-de-festejos-en-sanguesa-zangoza-2/';
export const PROCESS='https://www.sanguesa.es/wp-content/uploads/2026/05/PROCESO-DE-SELECCION-Y-BAREMO.doc';
export const ANNOUNCEMENT='https://www.sanguesa.es/wp-content/uploads/2026/05/Anuncio-Presentacion-Oferta-Empleo.docx';
const PROCESS_HASH='59548512123ea6f8d4040773ad61f75c6b9e95cbae758090371f78937956c6df';
const ANNOUNCEMENT_HASH='a7e78b55efffecb368a029081e0d7b2551058da3ac5d67313761704e03a1d2a7';

export function parseSanguesaCulture2026(html:string,processHash:string,announcementHash:string,now:string):Call{
  const $=load(html);
  const article=clean($('.noticia_text').first().text());
  const links=new Set($('.noticia_text a[href]').toArray().map(a=>new URL($(a).attr('href')!,PAGE).href));
  if(!clean($('.noticia_titulo').first().text()).includes('Oferta de empleo temporal para apoyo de la actividad Cultural, Turística y de Festejos en Sangüesa-Zangoza')
    ||!clean($('.noticia_fecha').first().text()).includes('08 de mayo de 2026')
    ||!article.includes('El Ayuntamiento de Sangüesa-Zangoza oferta el puesto de trabajo de auxiliar técnico')
    ||!article.includes('inscritas en el SNE-NL')
    ||!article.includes('antes del 21 de mayo de 2026')
    ||!article.includes('del 25 de mayo al 2 de junio')
    ||!links.has(PROCESS)||!links.has(ANNOUNCEMENT)
    ||processHash!==PROCESS_HASH||announcementHash!==ANNOUNCEMENT_HASH)
    throw new Error('Sangüesako 2026ko kultura-laguntzako deialdia edo agiriak aldatu dira');

  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'2026-cultural-support');
  call.title='Auxiliar técnico/a de apoyo cultural, turístico y de festejos';
  call.organization='Ayuntamiento de Sangüesa / Zangoza';call.location='Sangüesa / Zangoza';call.province='Navarra';
  call.category='Servicios';call.group='Sin clasificar';call.places=null;
  call.educationText='La noticia municipal no especifica una titulación mínima; consulta el proceso de selección oficial.';
  call.acceptedQualifications=[];
  call.requirements=['Inscripción previa en el SNE-NL en una de las ocupaciones indicadas en la noticia municipal antes del 21 de mayo de 2026.'];
  call.deadline='2026-06-02';call.status='Cerrada';
  call.description='Contratación temporal de apoyo cultural, turístico y de festejos. El currículum documentado se presentaba del 25 de mayo al 2 de junio de 2026. La inscripción previa en el SNE-NL tenía un plazo distinto. Los detalles de pruebas y baremo constan en el documento oficial; no se publica aquí un temario numerado.';
  call.sourceHash=hash(html+processHash+announcementHash);
  call.documents=[
    {title:'Proceso de selección y baremo · documento municipal',url:PROCESS,kind:'bases',checkedAt:now,sha256:processHash},
    {title:'Anuncio de la oferta · documento municipal',url:ANNOUNCEMENT,kind:'guia',checkedAt:now,sha256:announcementHash},
  ];
  return callSchema.parse(call);
}

export async function scrapeSanguesaCulture2026(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(PAGE);
  const process=await client.get(PROCESS);
  const announcement=await client.get(ANNOUNCEMENT);
  if(!process.body.subarray(0,8).equals(Buffer.from('d0cf11e0a1b11ae1','hex'))
    ||!announcement.body.subarray(0,4).equals(Buffer.from('504b0304','hex')))
    throw new Error('Sangüesako hautaketa-agiriak ez dira espero zen Word formatuan');
  return [parseSanguesaCulture2026(html,hash(process.body),hash(announcement.body),now)];
}
