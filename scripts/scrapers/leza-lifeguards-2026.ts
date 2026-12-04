import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='leza-lifeguards-2026';
export const LEZA_BOARD='https://ayuntamientodeleza.eus/es/tablon-de-anuncios';
export const LEZA_BASES='https://ayuntamientodeleza.eus/documents/2608629/eefea52c-9d3e-537d-561f-ae6bddde24f2';
// The signed five-page PDF is image-only. Pin the verified bytes rather than
// pretending pdftotext can check its contents.
export const LEZA_BASES_SHA256='58f2452425f94daef3b2e8648e71da2a0659982ba04af20ba9777f3b0c6eca90';

export function parseLezaLifeguards2026(pageHtml:string,pdfSha256:string,now:string):Call {
  const $=load(pageHtml);
  const link=$('a[href]').filter((_,node)=>{
    try {return new URL($(node).attr('href')!,LEZA_BOARD).href===LEZA_BASES;} catch {return false;}
  });
  if(clean($('h1').first().text())!=='Tablón de anuncios'
    ||link.length!==1
    ||!clean(link.first().text()).includes('ANUNCIO DE PROCESO DE SELECCION DE 2 SOCORRISTAS PARA LA PISCINA MUNICIPAL DE LEZA')
    ||!clean(link.first().text()).includes('CAMPAÑA 2026')
    ||pdfSha256!==LEZA_BASES_SHA256)
    throw new Error('Lezako 2026ko sorosleen udal-iragarkia edo oinarriak aldatu dira');

  const call=baseCall(SOURCE,LEZA_BOARD,now,'Euskadi');
  call.id=stableId(SOURCE,'leza-piscina-2026');
  call.title='Dos socorristas acuáticos · piscinas municipales 2026';
  call.organization='Ayuntamiento de Leza';call.location='Leza';call.province='Araba / Álava';
  call.category='Servicios';call.places=2;
  call.educationText='Título de Socorrista Acuático.';
  call.requirements=['Título de Socorrista Acuático.','Certificado de Delitos Sexuales de Menores.'];
  call.language=null;call.languageStatus='known';
  call.deadline='2026-06-02';call.status='Cerrada';
  call.description='Dos contratos laborales temporales para socorrismo acuático y control de accesos en la piscina municipal, del 1 de julio al 31 de agosto de 2026. Selección por concurso de méritos. Las bases fijan el cierre de solicitudes el 2 de junio de 2026 a las 14:00. El euskera y la experiencia son méritos. No hay examen ni temario publicado. El formulario anexo contiene una errata («dos (3)»); la convocatoria y las bases dicen dos. Solo se cubre esta campaña histórica, no otros procesos del tablón.';
  call.sourceHash=hash(pageHtml+LEZA_BASES_SHA256);
  call.documents=[{title:'Anuncio y bases municipales firmadas · socorristas 2026',url:LEZA_BASES,kind:'bases',checkedAt:now,sha256:LEZA_BASES_SHA256}];
  return callSchema.parse(call);
}

export async function scrapeLezaLifeguards2026(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(LEZA_BOARD);
  const pdf=(await client.get(LEZA_BASES)).body;
  if(!pdf.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Lezako oinarrien estekak ez du PDF bat itzuli');
  return [parseLezaLifeguards2026(page,hash(pdf),now)];
}
