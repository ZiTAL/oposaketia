import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='usurbil-admin-2025';
export const PAGE='https://www.usurbil.eus/eu/-/administraria';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2025/04/08/c2502406.pdf';
const BASES_HASH='62a170561d1b395a3ebdd31d84485c3feed796522a64448e44c8a3619653f438';

export function parseUsurbilAdmin2025(html:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(html);
  const article=clean($('.desarrollo').text());
  const page=clean($('body').text());
  const linked=$('.desarrollo a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(basesText);
  if(!linked||basesHash!==BASES_HASH
    ||!clean($('title').text()).includes('Administraria - Usurbil')
    ||!page.includes('2025·04·09')
    ||!article.includes('apirilaren 22tik maiatzaren 20a')
    ||!bases.includes('AYUNTAMIENTO DE USURBIL')
    ||!bases.includes('una (1) plaza de administrativo/a')
    ||!bases.includes('Subgrupo C1')
    ||!bases.includes('Título de Bachiller, Técnico o')
    ||!bases.includes('Perfil Lingüístico 3 o equivalente')
    ||!bases.includes('TEMARIO GENERAL')
    ||!bases.includes('TEMARIO ESPECÍFICO'))
    throw new Error('Usurbil: revisar la convocatoria y las bases de administraria 2025');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'administraria-2025-6.5.9.3');
  call.title='Administrativo/a de Servicios Sociales, Igualdad y Diversidad / Actividad Física y Deporte · 2025';
  call.organization='Ayuntamiento de Usurbil';call.location='Usurbil';call.province='Gipuzkoa';
  call.category='Administración';call.group='C1';call.places=1;
  call.educationText='Título de Bachiller, Técnico o equivalente.';
  call.acceptedQualifications=['bachiller','fp-medio'];
  call.requirements=[call.educationText,'Euskera C1 (perfil lingüístico 3), acreditable durante el proceso o mediante prueba.'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.deadline='2025-05-20';call.status='Cerrada';call.syllabusUrl=BASES;call.topics=[];
  call.description='Una plaza funcionarial C1 por concurso-oposición libre. La página municipal publica el plazo del 22 de abril al 20 de mayo de 2025; la inscripción está cerrada aunque el proceso figure entre los vigentes. Las bases del BOG 67/2025 incluyen temarios general y específico; no se transcriben los temas del PDF a dos columnas. Esta fuente cubre sólo esta convocatoria histórica, no los demás procesos municipales ni vacantes actuales.';
  call.documents=[{title:'BOG 67/2025 · convocatoria, bases y temarios',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(html+basesHash);
  return callSchema.parse(call);
}

export async function scrapeUsurbilAdmin2025(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseUsurbilAdmin2025(html,bases.text,bases.sha256,now)];
}
