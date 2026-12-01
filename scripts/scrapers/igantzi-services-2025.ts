import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='igantzi-services-2025';
export const IGANTZI_PAGE='https://www.igantzi.eus/deialdia/';
export const IGANTZI_BASES='https://www.igantzi.eus/wp-content/uploads/sites/97/2025/06/11.-NAO-iragark-deialdia.pdf';
export const IGANTZI_CORRECTION='https://www.igantzi.eus/wp-content/uploads/sites/97/2025/06/13.-NAO-iragarki-deialdi-akats-zuzenketa.pdf';
const BASES_HASH='b3d618bdfdf75f7cea6f9aa2f2c9876d67cf2e6b9770ced3130f6420b34d30ac';
const CORRECTION_HASH='ee09c915a17368775c6a4e318e1ae46157658849cd517423817466f947434857';

export function parseIgantziServices2025(page:string,bases:Buffer,correction:Buffer,now:string):Call{
  const $=load(page);
  const article=$('article').first();
  const links=new Set(article.find('a[href]').toArray().map(node=>new URL($(node).attr('href')!,IGANTZI_PAGE).href));
  if(!clean(article.text()).includes('ZERBITZU ANITZETAKO ENPLEGATU BAT KONTRATATZEKO OPOSIZIO-LEHIAKETA')
    ||!links.has(IGANTZI_BASES)||!links.has(IGANTZI_CORRECTION)
    ||!clean(article.text()).includes('Azterketa teorikoa'))
    throw new Error('Igantziko udal-deialdia edo prozesuaren egoera aldatu da');
  if(!bases.subarray(0,5).equals(Buffer.from('%PDF-'))||hash(bases)!==BASES_HASH
    ||!correction.subarray(0,5).equals(Buffer.from('%PDF-'))||hash(correction)!==CORRECTION_HASH)
    throw new Error('Igantziko oinarriak edo B2/B1 zuzenketa aldatu dira; eskuz berrikusi');

  const call=baseCall(SOURCE,IGANTZI_PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'bon-2025-122-26');
  call.title='Empleado/a de servicios múltiples';
  call.organization='Ayuntamiento de Igantzi';call.location='Igantzi';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText='Graduado Escolar, ESO, Formación Profesional de primer grado o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.language=null;call.languageStatus='unknown';
  call.requirements=[call.educationText,'Permiso de conducir B.','Euskera B2 oral y B1 escrito, según la corrección del BON 145/2025.','No haber sido condenado por delitos contra la libertad e indemnidad sexuales o trata de seres humanos.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de una plaza funcionarial de turno libre y lista de contratación temporal. Las bases y el temario figuran en el BON 122/2025. El BON 145/2025 corrige el perfil lingüístico a B2 oral y B1 escrito; el filtro de idioma queda sin nivel único. La página municipal publica actas del examen teórico, por lo que la inscripción ya terminó. No se convierte el plazo relativo de las bases en una fecha absoluta.';
  call.topics=[];call.syllabusUrl='https://bon.navarra.es/eu/iragarkia/-/texto/2025/122/26';
  call.sourceHash=hash(page+BASES_HASH+CORRECTION_HASH);
  call.documents=[
    {title:'BON 2025/122/26 · bases y temario (II. anexo)',url:IGANTZI_BASES,kind:'bases',checkedAt:now,sha256:BASES_HASH},
    {title:'BON 2025/145/16 · corrección del perfil lingüístico',url:IGANTZI_CORRECTION,kind:'guia',checkedAt:now,sha256:CORRECTION_HASH},
  ];
  return callSchema.parse(call);
}

export async function scrapeIgantziServices2025(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(IGANTZI_PAGE);
  const bases=(await client.get(IGANTZI_BASES)).body;
  const correction=(await client.get(IGANTZI_CORRECTION)).body;
  return [parseIgantziServices2025(page,bases,correction,now)];
}
