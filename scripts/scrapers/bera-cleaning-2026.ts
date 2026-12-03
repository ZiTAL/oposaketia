import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='bera-cleaning-2026';
export const PAGE='https://bera.eus/es/empleo-publico/';
export const BASES='https://bon.navarra.es/es/anuncio/-/texto/2026/236/16';
const EDUCATION='Certificado de Escolaridad o equivalente';

export function parseBeraCleaning2026(pageHtml:string,basesHtml:string,now:string):Call{
  const page=load(pageHtml),bon=load(basesHtml);
  const section=page('#LIMPIEZA2');
  const pageText=clean(section.text());
  const legal=clean(bon('body').text());
  const topicHeading=bon('p').filter((_,node)=>clean(bon(node).text())==='ANEXO II.–TEMARIO').first();
  const topics=topicHeading.nextAll('p').toArray().map(node=>clean(bon(node).text()))
    .filter(text=>/^\d{1,2}\.\s*[–-]/.test(text));
  if(section.length!==1||section.find(`a[href="${BASES}"]`).length!==1
    ||!pageText.includes('hasta el 16-12-2026')
    ||clean(bon('p.a-denominacion').first().text())!=='BERA'
    ||!clean(bon('h2').first().text()).includes('BOLETÍN Nº 236 - 26 de noviembre de 2026')
    ||!legal.includes('Resolución de Alcaldía número 311, de 6 de noviembre de 2026')
    ||!legal.includes('dos plazas de personal de limpieza con conocimientos de euskera, al servicio del Ayuntamiento de Bera')
    ||!legal.includes('carácter de personal laboral fijo del Ayuntamiento de Bera')
    ||!legal.includes('retribuciones del nivel E')
    ||!legal.includes(EDUCATION)
    ||!legal.includes('B2 en capacidades orales y B1 en capacidades escritas')
    ||!legal.includes('Dicho nivel de conocimiento del idioma también se podrá acreditar mediante la prueba')
    ||!legal.includes('veinte días naturales contados a partir del siguiente al de la publicación')
    ||topics.length!==9||topics.some((text,index)=>!text.startsWith(`${index+1}.`))
    ||!topics[0].includes('Conceptos generales de limpieza')
    ||!topics[8].includes('Geografía de Bera'))
    throw new Error('Berako 2026ko garbiketa-deialdia edo oinarriak aldatu dira');

  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'2026-236-16-cleaning');
  call.title='Personal de limpieza · concurso-oposición 2026';
  call.organization='Ayuntamiento de Bera';call.location='Bera';call.province='Navarra';
  call.category='Servicios';call.group='E';call.places=2;
  call.educationText=EDUCATION+'.';call.acceptedQualifications=[];
  call.requirements=[call.educationText,'Euskera B2 oral y B1 escrito, acreditable también mediante prueba.'];
  call.language=null;call.languageStatus='known';
  call.deadline='2026-12-16';call.status=now.slice(0,10)<=call.deadline?'Abierta':'Cerrada';
  call.description='Dos plazas laborales fijas a jornada completa mediante concurso-oposición. Las bases también prevén una relación para contrataciones temporales de aspirantes sin plaza. El plazo municipal termina el 16/12/2026; comprueba el horario y demás requisitos en las bases oficiales.';
  call.topics=topics;call.syllabusUrl=BASES;
  call.sourceHash=hash(pageHtml+basesHtml);
  call.documents=[{title:'BON 2026/236/16 · convocatoria, bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:hash(basesHtml)}];
  return callSchema.parse(call);
}

export async function scrapeBeraCleaning2026(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PAGE),bases=await client.text(BASES);
  return [parseBeraCleaning2026(page,bases,now)];
}
