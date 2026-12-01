import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='aparkabisa-works-2026';
export const PAGE='https://www.aparkabisa.com/empleo/seleccion-de-responsable-de-obras-en-infraestructuras-e-instalaciones/';
export const BASES='https://www.aparkabisa.com/wp-content/uploads/2026/03/BASES.pdf';
const BASES_HASH='406f91a04c85cf94d3c84ff673b5cbb4dd850cbfc509baa77e923fe0de54863e';
const TITLE='Selección de Responsable de obras en infraestructuras e instalaciones';
const EDUCATION='Ingeniero/a Técnico/a, como titulación mínima exigida en las bases.';

export function parseAparkabisaWorks2026(html:string,basesText:string,basesHash:string,now:string):Call{
  const $=load(html),text=clean($('body').text()),bases=clean(basesText);
  const links=new Set($('a[href]').toArray().map(element=>new URL($(element).attr('href')!,PAGE).href));
  if(!$('h1').toArray().some(element=>clean($(element).text())===TITLE)
    ||!text.includes('Aparkabisa publica una oferta de empleo')
    ||!text.includes('9 marzo, 2026')
    ||!links.has(BASES)
    ||basesHash!==BASES_HASH
    ||!bases.includes('contratación laboral de Personal responsable de obras en infraestructuras e instalaciones')
    ||!bases.includes('Ingeniero/a Técnico/a')
    ||!bases.includes('Como mínimo acreditar 5 años de experiencia')
    ||!bases.includes('como mínimo 5 años de experiencia con la administración')
    ||!bases.includes('El plazo de presentación finalizará el día 6 de marzo a las 20:00 horas.'))
    throw new Error('Aparkabisako 2026ko obren arduradunaren deialdia edo oinarriak aldatu dira');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'works-infrastructure-2026');
  call.title=TITLE;
  call.organization='Aparkabisa';call.location='Sin concretar';call.province=null;
  call.category='Servicios';call.group='';call.places=null;
  call.educationText=EDUCATION;call.acceptedQualifications=[];
  call.requirements=[EDUCATION,'Gutxienez 5 urteko esperientzia oinarrietan zehaztutako arloetan.','Gutxienez 5 urteko esperientzia administrazioarekin.'];
  call.language=null;call.languageStatus='unknown';
  call.deadline=null;call.status='Cerrada';
  call.description='2026ko martxoan argitaratutako obren, azpiegituren eta instalazioen arduradunaren hautaketa. Oinarriek martxoaren 6ko 20:00etako epea ematen dute, urtea zehaztu gabe; ez da egun absoluturik gordetzen. Webguneak azken puntuazioak argitaratu ditu. Ez da gai-zerrenda zenbakiturik argitaratzen.';
  call.sourceHash=hash(html+BASES_HASH);
  call.documents=[{title:'Obren arduradunaren hautaketa-oinarriak',url:BASES,kind:'bases',checkedAt:now,sha256:BASES_HASH}];
  return callSchema.parse(call);
}

export async function scrapeAparkabisaWorks2026(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PAGE),bases=await pdfText(client,BASES);
  return [parseAparkabisaWorks2026(page,bases.text,bases.sha256,now)];
}
