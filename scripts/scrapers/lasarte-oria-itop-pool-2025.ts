import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='lasarte-oria-itop-pool-2025';
export const INDEX='https://www.lasarte-oria.eus/eu/indarrean-dauden-deialdiak';
export const PAGE='https://www.lasarte-oria.eus/eu/-/299323-98';
export const BASES='https://www.lasarte-oria.eus/documents/298010/43251701/DecretoBasesITOP.pdf/1a723f3f-a47b-7c81-15de-04ffe50e7a97?t=1760945144146';
const BASES_HASH='8399fb2bfdc9106d0ebee05964672a83abfaacebbdd9c505e57dff755be73be6';

function linksTo(html:string,base:string,target:string) {
  const $=load(html);
  return $('a[href]').toArray().some(node=>new URL($(node).attr('href')!,base).href===target);
}

export function parseLasarteOriaItopPool2025(indexHtml:string,pageHtml:string,basesText:string,basesHash:string,now:string):Call {
  const page=clean(load(pageHtml).text()),bases=clean(basesText);
  if(!linksTo(indexHtml,INDEX,PAGE)||!linksTo(pageHtml,PAGE,BASES)
    ||!page.includes('Herri Lanetako Ingenieri Teknikoak (A2) lanpoltsa')
    ||!page.includes('2025·10·20')||!page.includes('Urriaren 20tik 24ra')
    ||basesHash!==BASES_HASH||!bases.includes('2025IP440050')
    ||!bases.includes('bolsa de trabajo de')
    ||!bases.includes('Ingeniero/a Técnico/a de Obras Públicas o de Grado')
    ||!bases.includes('Perfil Lingüístico 3º')
    ||!bases.includes('24 de octubre de 2025'))
    throw new Error('Lasarte-Oria: revisar la bolsa ITOP 2025 y sus bases');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'2025IP440050');
  call.title='Ingeniero/a Técnico/a de Obras Públicas · bolsa 2025';
  call.organization='Ayuntamiento de Lasarte-Oria';call.location='Lasarte-Oria';call.province='Gipuzkoa';
  call.category='Servicios';call.group='A2';call.places=null;
  call.educationText='Título oficial u homologado de Ingeniería Técnica de Obras Públicas o grado en Ingeniería Civil que habilite para ejercer esa profesión, según las bases.';
  call.acceptedQualifications=[];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 3 o nivel C1 de euskera acreditado; no se realiza prueba de euskera en este proceso.','Inscripción en la oferta de Lanbide. Consulta las bases para los demás requisitos.'];
  call.deadline='2025-10-24';call.status='Cerrada';call.syllabusUrl=BASES;call.topics=[];
  call.description='Expediente 2025IP440050 para constituir una bolsa temporal de Ingeniería Técnica de Obras Públicas. La inscripción por Lanbide terminó el 24/10/2025 a las 23:59. Las bases incluyen materias para una prueba tipo test y ejercicios prácticos, sin extraer temas del PDF bilingüe a dos columnas. La ficha figura entre las convocatorias municipales en curso y recibió un aviso en octubre de 2026; esto no acredita una inscripción abierta ni la vigencia actual de la bolsa. No cubre otros procesos municipales ni acredita vacantes actuales.';
  call.documents=[{title:'Lasarte-Oriako Udala · decreto y bases de la bolsa ITOP',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(indexHtml+pageHtml+basesHash);
  return callSchema.parse(call);
}

export async function scrapeLasarteOriaItopPool2025(client:OfficialClient,now:string):Promise<Call[]> {
  const index=await client.text(INDEX),page=await client.text(PAGE),bases=await pdfText(client,BASES);
  return [parseLasarteOriaItopPool2025(index,page,bases.text,bases.sha256,now)];
}
