import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='guenes-admin-2026';
export const PAGE='https://www.guenes.eus/es-ES/empleo/OfertasPublicasdeEmpleo/Paginas/EP_vigente_convocatoria-3-plazas-administrativo-concurso-oposicion.aspx';
export const BASES='https://www.guenes.eus/es-ES/empleo/OfertasPublicasdeEmpleo/ep_convocatoria_3_plazas_administrativo_concurso_o/01-bases.pdf';
export const IVAP='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/guenes_admin_bob197/es_def/index.shtml';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-5743';
const BASES_HASH='79b46aa973b20c1566eda0ebd61982dfe71273a1b520bfea072d63346704cba1';

export function parseGuenesAdmin2026(pageHtml:string,ivapHtml:string,boeHtml:string,basesHash:string,now:string):Call {
  const $=load(pageHtml);
  const links=$('a[href]').toArray().map(element=>new URL($(element).attr('href')!,PAGE).href);
  const page=clean($('body').text());
  const ivap=clean(load(ivapHtml)('body').text());
  const boe=clean(load(boeHtml)('body').text());
  if(!links.includes(BASES)||basesHash!==BASES_HASH
    ||!page.includes('Convocatoria 3 plazas administrativo concurso oposición')
    ||!ivap.includes('Ayuntamiento de Güeñes')||!ivap.includes('15/04/2026')
    ||!ivap.includes('Título de Bachiller o técnico')
    ||!ivap.includes('Perfil lingüístico exigido: 2, preceptivo')
    ||!boe.includes('Tres plazas de Administrativo/a')
    ||!boe.includes('concurso-oposición, en turno libre')
    ||!boe.includes('9 de diciembre de 2025'))
    throw new Error('Güeñesko administrari-deialdia edo agiriak berrikusi behar dira');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'administrativos-2026');
  call.title='Tres plazas de Administrativo/a · concurso-oposición';
  call.organization='Ayuntamiento de Güeñes';call.location='Güeñes';call.province='Bizkaia';
  call.category='Administración';call.group='C1';call.places=3;
  call.educationText='Título de Bachiller o técnico de formación profesional de grado medio, o equivalente, según la ficha oficial de IVAP.';
  call.acceptedQualifications=['bachiller','fp-medio'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 2 de euskera preceptivo, según IVAP.'];
  call.deadline='2026-04-15';call.status='En curso';
  call.syllabusUrl=null;call.topics=[];
  call.description='Tres plazas funcionariales C1 por turno libre y concurso-oposición. IVAP indica solicitudes del 13/03/2026 al 15/04/2026; el plazo de inscripción está cerrado. La página municipal publica bases, listados y resultados del primer ejercicio. El PDF municipal de bases es una imagen sin texto extraíble: no se transcribe ni se infiere su temario. BOE-A-2026-5743 advierte de una rectificación publicada en BOB 235/2025; deben consultarse ambas publicaciones antes de usar las bases. Esta fuente cubre sólo este proceso, no las demás convocatorias municipales.';
  call.documents=[{title:'Bases municipales (PDF escaneado)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},{title:'BOE-A-2026-5743 · convocatoria y rectificación',url:BOE,kind:'guia',checkedAt:now,sha256:null}];
  call.sourceHash=hash(basesHash+hash(ivapHtml)+hash(boeHtml));
  return callSchema.parse(call);
}

export async function scrapeGuenesAdmin2026(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(PAGE);
  const ivap=await client.text(IVAP);
  const boe=await client.text(BOE);
  const bases=await client.get(BASES);
  if(!bases.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Güeñesko oinarrien esteka ez da PDF bat');
  return [parseGuenesAdmin2026(page,ivap,boe,hash(bases.body),now)];
}
