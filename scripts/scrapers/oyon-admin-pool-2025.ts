import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='oyon-admin-pool-2025';
export const PAGE='https://ayuntamientodeoyon.eus/es/empleo/ayuntamiento-de-oyon-oion.html';
export const BASES='https://ayuntamientodeoyon.eus/images/trabajo/ayuntamiento/25/07/administrativo/Bases_reguladoras_Bolsa_Trabajo_Adm_C1.pdf';
export const NOTICE='https://ayuntamientodeoyon.eus/images/trabajo/ayuntamiento/25/07/administrativo/Anuncio_Bolsa_Trabajo_AdmvC1.pdf';
const BASES_HASH='efe1bade52add058d9ff55aadfe7b66565e20c2eff3b74cfbff52ff740e286da';
const NOTICE_HASH='42646f8a3f3a5c06789315864c6e2eb9a24e9f855cc6af99da5daa7cefc74aa8';

export function parseOyonAdminPool2025(pageHtml:string,basesHash:string,noticeHash:string,now:string):Call{
  const $=load(pageHtml);
  const content=clean($('body').text());
  const links=new Set($('a[href]').map((_,element)=>new URL($(element).attr('href')!,PAGE).href).get());
  if(basesHash!==BASES_HASH||noticeHash!==NOTICE_HASH||!links.has(BASES)||!links.has(NOTICE)
    ||!content.includes('CREACIÓN DE UNA BOLSA DE TRABAJO PARA ADMINISTRATIVO/A EN EL AYUNTAMIENTO DE OYON/OION')
    ||!content.includes('11 Julio 2025'))
    throw new Error('Oyón-Oion: revisar la bolsa administrativa municipal de 2025');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'administrativo-2025');
  call.title='Bolsa de trabajo de administrativo/a · 2025';
  call.organization='Ayuntamiento de Oyón-Oion';
  call.location='Oyón-Oion';call.province='Araba / Álava';
  call.category='Administración';call.group='Sin clasificar';call.places=null;
  call.educationText='La página municipal no especifica la titulación; consulta las bases escaneadas.';
  call.requirements=['Consultar los requisitos en las bases oficiales escaneadas.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Bolsa de trabajo para administrativo/a anunciada por el Ayuntamiento el 11/07/2025. Los PDF oficiales de anuncio y bases están disponibles, pero son imágenes sin texto extraíble; esta ficha no atribuye requisitos, plazo absoluto ni temario. El plazo de inscripción histórico está cerrado; la vigencia actual de la bolsa no está verificada. No cubre otros procesos municipales.';
  call.documents=[
    {title:'Ayuntamiento de Oyón-Oion · bases de la bolsa administrativa 2025',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'Ayuntamiento de Oyón-Oion · anuncio de la bolsa administrativa 2025',url:NOTICE,kind:'bases',checkedAt:now,sha256:noticeHash},
  ];
  call.sourceHash=hash(pageHtml+basesHash+noticeHash);
  return callSchema.parse(call);
}

export async function scrapeOyonAdminPool2025(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PAGE);
  const bases=await client.get(BASES);
  const notice=await client.get(NOTICE);
  if(!bases.body.subarray(0,5).equals(Buffer.from('%PDF-'))||!notice.body.subarray(0,5).equals(Buffer.from('%PDF-')))
    throw new Error('Oyón-Oion: los documentos oficiales no son PDF');
  return [parseOyonAdminPool2025(page,hash(bases.body),hash(notice.body),now)];
}
