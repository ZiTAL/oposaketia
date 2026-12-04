import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='arraia-maeztu-pools-2026';
export const PAGE='https://www.arraia-maeztu.eus/convocatoria-bolsa-de-trabajo-de-socorristas-y-taquilleros-verano-2026/';
export const BASES='https://www.arraia-maeztu.eus/wp-content/uploads/2026/04/Bases-socorristas-y-taquilleros-Parque-Zumalde_.pdf';
export const NOTICE='https://www.arraia-maeztu.eus/wp-content/uploads/2026/04/bando-bolsa-socorristas-y-taquilleros.pdf';
const BASES_HASH='c1d317e7811ef0474098a534bbe7961521d44a2ebcde5250641a5e2dacf963a8';
const NOTICE_HASH='473d0c4519d53b57ebe6a040796abf61fde918bf999c9fd503a0c7565d13572e';

export function parseArraiaMaeztuPools2026(pageHtml:string,basesText:string,basesHash:string,noticeHash:string,now:string):Call{
  const page=clean(load(pageHtml)('article').text());
  const links=new Set(load(pageHtml)('article a[href]').map((_,element)=>load(pageHtml)(element).attr('href')).get());
  const bases=clean(basesText);
  if(basesHash!==BASES_HASH||noticeHash!==NOTICE_HASH||!links.has(BASES)||!links.has(NOTICE)
    ||!page.includes('Convocatoria Bolsa de Trabajo de socorristas/taquilleros')
    ||!page.includes('13 hasta el 24 de mayo')
    ||!bases.includes('BASES SELECCIÓN TAQUILLEROS/SOCORRISTAS')
    ||!bases.includes('creación de una bolsa de trabajo')
    ||!bases.includes('periodo del 12 de junio al 6 de septiembre')
    ||!bases.includes('título oficial de socorrismo')
    ||!bases.includes('Perfil lingüístico 1, 2 o 3 del IVAP')
    ||!bases.includes('desde el día 13 hasta el día 24 de abril')
    ||!bases.includes('una única fase de concurso'))
    throw new Error('Arraia-Maeztuko 2026ko igerilekuetako oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'zumalde-pools-2026');
  call.title='Bolsa de socorristas/taquilleros · piscinas de Zumalde 2026';
  call.organization='Ayuntamiento de Arraia-Maeztu';
  call.location='Maeztu';call.province='Araba / Álava';
  call.category='Servicios';call.group='Sin clasificar';call.places=null;
  call.educationText='Título oficial de socorrismo expedido por la Federación de Salvamento y Socorrismo, Cruz Roja Española o centro autorizado y homologado.';
  call.acceptedQualifications=[];
  call.requirements=[call.educationText,'Perfil lingüístico 1, 2 o 3 del IVAP o certificado equivalente.','Tener al menos 16 años.'];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Bolsa de personal laboral temporal para las piscinas municipales de Zumalde durante la temporada del 12 de junio al 6 de septiembre de 2026. Selección por concurso de méritos, sin temario de examen. Las bases mencionan dos personas seleccionadas, pero la bolsa no garantiza dos contrataciones; no se fija número de plazas. La página municipal y el bando firmado indican solicitudes del 13 al 24 de mayo, mientras que las bases dicen del 13 al 24 de abril. Los documentos oficiales discrepan; no se publica aquí un último día de solicitud. El proceso histórico está cerrado. Solo se cubre esta convocatoria, no otras bolsas, procesos o vacantes actuales.';
  call.documents=[
    {title:'Bases de selección · bolsa de socorristas/taquilleros de Zumalde 2026',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'Bando municipal · bolsa de socorristas/taquilleros 2026',url:NOTICE,kind:'bases',checkedAt:now,sha256:noticeHash},
  ];
  call.sourceHash=hash(pageHtml+basesHash+noticeHash);
  return callSchema.parse(call);
}

export async function scrapeArraiaMaeztuPools2026(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  const notice=await client.get(NOTICE);
  if(!notice.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Udal-bandoa ez da PDF bat');
  return [parseArraiaMaeztuPools2026(page,bases.text,bases.sha256,hash(notice.body),now)];
}
