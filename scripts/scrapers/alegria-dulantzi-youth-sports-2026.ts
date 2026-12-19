import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='alegria-dulantzi-youth-sports-2026';
export const PAGE='https://www.alegria-dulantzi.eus/es/ficha-5998-Se_modifican_las_bases_por_las_que_se_ha_de_regir_el_proceso_para_la_creaci%C3%B3n_de_una_bolsa_de_trabajo_para_la_cobertura_con_car%C3%A1cter_interino_de_tecnico_de_deportes_y_juventud.html';
export const BASES='https://www.alegria-dulantzi.eus/ficheros/bolsa-interino-tecnico-deportesyjuventud.pdf';
export const BASES_SHA256='013be6bf89adf163b5c54d73a714025222ea9405f7ed8bb90ea9377b4bc05d45';

export function parseAlegriaDulantziYouthSports2026(pageHtml:string,text:string,sha256:string,now:string):Call{
  const $=load(pageHtml);
  const linked=$('a[href]').toArray().some(node=>{
    try{return new URL($(node).attr('href')!,PAGE).href===BASES;}catch{return false;}
  });
  const content=clean(text);
  if(!linked||!clean($('title').text()).includes('Se modifican las bases')
    ||sha256!==BASES_SHA256
    ||!content.includes('2026-02049')
    ||!content.includes('miércoles, 15 de julio de 2026')
    ||!content.includes('AYUNTAMIENTO DE ALEGRÍA-DULANTZI')
    ||!content.includes('Decreto de Alcaldía número 2026-0111 de fecha 3 de julio de 2026')
    ||!content.includes('mediante concurso-oposición libre')
    ||!content.includes('Grupo: A2')
    ||!content.includes('título universi- tario de grado medio o equivalente o grado universitario')
    ||!content.includes('Estar en posesión del perfil lingüístico 3 (PL 3) o equivalente de euskera')
    ||!content.includes('veinte (20) días hábiles contados a partir del siguiente al anuncio de la convocatoria en el BOTHA')
    ||!content.includes('TEMARIO 1. La Constitución Española de 1978')
    ||!content.includes('57. Decreto 131/2004, de 29 de junio'))
    throw new Error('Alegría-Dulantzi: no se identifican las bases de juventud y deportes de 2026');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'botha-2026-02049');
  call.title='Bolsa de técnico/a de Juventud y Deportes · 2026';
  call.organization='Ayuntamiento de Alegría-Dulantzi';
  call.location='Alegría-Dulantzi';call.province='Araba / Álava';
  call.category='Servicios';call.group='A2';call.places=null;
  call.educationText='Título universitario de grado medio o equivalente o grado universitario.';
  call.acceptedQualifications=['grado'];
  call.language=null;call.languageStatus='unknown';
  call.requirements=[call.educationText,'Perfil lingüístico 3 (PL 3) o equivalente de euskera.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Bolsa de empleo para cubrir con carácter interino el puesto de técnico/a de Juventud y Deportes mediante concurso-oposición libre. Las bases originales de abril se modificaron el 15/07/2026; se usan las bases actualizadas. Estas fijan 20 días hábiles desde el anuncio en BOTHA para solicitar, sin calcular último día absoluto. La bolsa no equivale a una plaza fija y su vigencia actual no está comprobada. El temario de 57 temas está en las bases.';
  call.syllabusUrl=BASES;
  call.sourceHash=hash(pageHtml+sha256);
  call.documents=[{title:'BOTHA 2026/80/2049 · bases actualizadas y temario',url:BASES,kind:'bases',checkedAt:now,sha256}];
  return callSchema.parse(call);
}

export async function scrapeAlegriaDulantziYouthSports2026(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseAlegriaDulantziYouthSports2026(page,bases.text,bases.sha256,now)];
}
