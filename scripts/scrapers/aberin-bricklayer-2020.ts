import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='aberin-bricklayer-2020';
export const PAGE='https://www.aberin-muniain.org/archives/729';
export const BASES='https://www.aberin-muniain.org/wp-content/uploads/2020/03/Bases-Contrataci%C3%B3n-oficial-alba%C3%B1il-1.pdf';
const BASES_SHA256='3c2dc5801abf5fc5e11a627a16fd3b7bc8d9efeeb886f92488b9685d138700c4';

export function parseAberinBricklayer2020(html:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(html);
  const article=$('article').first();
  const linked=article.find('a[href]').toArray().some(element=>{
    const url=new URL($(element).attr('href')!,PAGE);
    return url.hostname==='www.aberin-muniain.org'&&url.pathname===new URL(BASES).pathname;
  });
  const text=clean(basesText);
  if(!linked||!clean(article.text()).includes('Bando contratación Albañil')
    ||basesHash!==BASES_SHA256
    ||!text.includes('BASES DE CONTRATACIÓN DE OFICIAL ALBAÑIL DE PRIMERA EN ABERIN')
    ||!text.includes('contratación temporal de un oficial albañil de primera')
    ||!text.includes('Experiencia de más de 5 años en el sector de la construcción')
    ||!text.includes('Figurar inscrito/a como demandante de empleo')
    ||!text.includes('del 30 de marzo al 6 de abril')
    ||!text.includes('Aberin, a 27 de marzo de 2.020'))
    throw new Error('Aberingo 2020ko igeltsero-deialdia edo oinarriak aldatu dira');

  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'2020-oficial-albanil');
  call.title='Oficial albañil de primera · contratación temporal';
  call.organization='Ayuntamiento de Aberin';call.location='Aberin';call.province='Navarra';
  call.category='Servicios';call.places=1;
  call.educationText='Las bases no especifican una titulación académica.';
  call.requirements=['Más de 5 años de experiencia en construcción, acreditados con informe de vida laboral.','Inscripción como demandante de empleo en el Servicio Navarro de Empleo.'];
  call.deadline='2020-04-06';call.status='Cerrada';
  call.description='Convocatoria municipal histórica de 2020 para contratar temporalmente a un oficial albañil de primera durante un mes y formar una bolsa de seis meses. Las bases, firmadas el 27 de marzo de 2020, fijaron solicitudes por correo electrónico del 30 de marzo al 6 de abril. No especifican titulación académica ni temario. La bolsa y el plazo están vencidos; esta ficha no acredita vacantes actuales ni cubre otras convocatorias de Aberin.';
  call.documents=[{title:'Bases municipales de contratación de oficial albañil · 27/03/2020',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(html+basesHash);
  return callSchema.parse(call);
}

export async function scrapeAberinBricklayer2020(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseAberinBricklayer2020(html,bases.text,bases.sha256,now)];
}
