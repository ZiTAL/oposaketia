import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='petilla-stabilization-2022';
export const PETILLA_PAGE='https://www.petilladearagon.org/proceso-estabilizacion/';
export const PETILLA_NEWS='https://www.petilladearagon.org/noticias/convocatoria-estabilizacion-empleo/';
export const PETILLA_BASES='https://www.petilladearagon.org/wp-content/uploads/2022/11/CONVOCATORIA-ESTABILIZACION-y-CONSOLIDACION-DEL-EMPLEO-TEMPORAL-PETILLA-DE-ARAGON-2022.pdf';
const BASES_SHA256='5f47194d7023a00f6bd30767c9161755e61b61a8388678f87b264b499a101c1b';

export function parsePetillaStabilization2022(pageHtml:string,newsHtml:string,basesText:string,basesHash:string,now:string):Call{
  const $=load(pageHtml);
  const page=clean($('body').text());
  const news=load(newsHtml);
  const bases=clean(basesText.normalize('NFKC'));
  const annex=bases.split('ANEXO I.').at(-1)??'';
  if(!page.includes('PROCESO DE ESTABILIZACIÓN PETILLA DE ARAGÓN')
    ||!$('a[href]').toArray().some(node=>$(node).attr('href')?.endsWith('/14-2022-convocatoria-OPE.pdf'))
    ||!page.includes('VALORACIÓN DEFINITIVA')
    ||!clean(news('body').text()).includes('RESOLUCIÓN Nº 14/2022')
    ||!news('a[href]').toArray().some(node=>news(node).attr('href')===PETILLA_BASES)
    ||basesHash!==BASES_SHA256
    ||!bases.includes('RESOLUCIÓN No 14/2022')
    ||!bases.includes('Alcalde-Presidente del Ayuntamiento de Petilla de Aragón')
    ||!bases.includes('mediante concurso de méritos')
    ||!annex.includes('AY U N TA M I E N TO D E P E T I L L A D E')
    ||!annex.includes('Oficial')||!annex.includes('administrat')
    ||!annex.includes('Funcionario')||!annex.includes('20,5%')
    ||!annex.includes('título de Bachillerato')||!annex.includes('de segundo grado')
    ||!annex.includes('Carnet de')||!annex.includes('conducir B'))
    throw new Error('Petillako egonkortze-deialdia edo oinarriak aldatu dira');

  const call=baseCall(SOURCE,PETILLA_PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'14-2022-oficial-administrativo');
  call.title='Oficial administrativo/a · estabilización 2022';
  call.organization='Ayuntamiento de Petilla de Aragón';
  call.location='Petilla de Aragón';call.province='Navarra';
  call.category='Administración';call.group='C';call.places=1;
  call.educationText='Título de Bachillerato, Formación Profesional de segundo grado o equivalente.';
  call.acceptedQualifications=['bachiller','fp-superior'];
  call.requirements=[call.educationText,'Carnet de conducir B.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Una plaza funcionarial al 20,5 % de jornada, por concurso de méritos. Las bases fijan 15 días naturales desde la publicación en el BON, sin fecha final absoluta en el documento. La página municipal publica la valoración definitiva de 2023. No hay prueba con temario en estas bases.';
  call.sourceHash=hash(pageHtml+'\n'+newsHtml+'\n'+basesHash);
  call.documents=[{title:'Petilla de Aragón · convocatoria y bases 14/2022',url:PETILLA_BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  return callSchema.parse(call);
}

export async function scrapePetillaStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PETILLA_PAGE);
  const news=await client.text(PETILLA_NEWS);
  const bases=await pdfText(client,PETILLA_BASES);
  return [parsePetillaStabilization2022(page,news,bases.text,bases.sha256,now)];
}
