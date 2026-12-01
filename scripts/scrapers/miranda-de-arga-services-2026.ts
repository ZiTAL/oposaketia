import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,pdfText,stableId} from './shared';

const SOURCE='miranda-de-arga-services-2026';
export const PAGE='https://www.mirandadearga.es/portal/seccion.aspx?N=754';
export const BASES='https://www.mirandadearga.es/docs/Bases_diligenciado_-_SEFYCU_391584.pdf';
export const BON='https://www.mirandadearga.es/docs/Anuncio_-_Boletin_Oficial_de_Navarra(1).pdf';
const BASES_HASH='96b7a67e5f68b829a56d0071eed5bfd000d17a828aade60096fcc9bfd1a6c0c2';
const BON_HASH='dd1e1b86a4595c707d5cb493496d0fffe96981f70ac38454c9f17043b152014e';

function officialTopics(text:string):string[]{
  const tail=text.slice(text.lastIndexOf('ANEXO II'));
  const topics:string[]=[];
  for(const line of tail.split(/\r?\n/)){
    if(/^\s*MIRANDA DE ARGA\s*$/.test(line)&&topics.length)break;
    const match=line.match(/^\s*([1-6])\s*\.\s*[–-]?\s*(.+)/);
    if(match){topics.push(`${match[1]}. ${clean(match[2])}`);if(match[1]==='6')break;}
    else if(topics.length&&clean(line)&&!/^\s*(?:ANEXO|Temario)\s*$/i.test(line))topics[topics.length-1]+=' '+clean(line);
  }
  return topics;
}

export function parseMirandaDeArgaServices2026(html:string,basesText:string,basesHash:string,bonHash:string,now:string):Call{
  const $=load(html);
  const article=$('#plan754');
  const links=new Set(article.find('a[href]').toArray().map(element=>new URL($(element).attr('href')!,PAGE).href));
  const bases=clean(basesText);
  if(!article.length||!clean(article.text()).includes('relación de aspirantes a la contratación temporal del puesto de trabajo de empleado/a de servicios múltiples en el Ayuntamiento de Miranda de Arga')
    ||!links.has(BASES)||!links.has(BON)||!clean(article.text()).includes('Acta constitución Tribunal')
    ||basesHash!==BASES_HASH||bonHash!==BON_HASH
    ||!bases.includes('CONSTITUCIÓN DE UNA RELACIÓN DE ASPIRANTES A LA CONTRATACIÓN TEMPORAL')
    ||!bases.includes('EN EL AYUNTAMIENTO DE MIRANDA DE ARGA')
    ||!bases.includes('Graduado en E.S.O., Graduado Escolar, Formación Profesional de Grado Medio o equivalente')
    ||!bases.includes('carnet de conducir tipo B')
    ||!bases.includes('plazo de 10 días naturales'))
    throw new Error('Miranda de Argako 2026ko zerbitzu anitzeko deialdia edo agiriak aldatu dira');
  const topics=officialTopics(basesText);
  if(topics.length!==6||!topics[0].includes('prevención de riesgos laborales')||!topics[5].includes('residuos'))
    throw new Error('Miranda de Argako gai-zerrenda berrikusi behar da');
  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'2026-servicios-multiples-lista');
  call.title='Empleado/a de servicios múltiples · lista de contratación temporal';
  call.organization='Ayuntamiento de Miranda de Arga';call.location='Miranda de Arga';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=null;
  call.educationText='Graduado en E.S.O., Graduado Escolar, Formación Profesional de Grado Medio o equivalente.';
  call.acceptedQualifications=educationIds(call.educationText);
  call.requirements=[call.educationText,'Carnet de conducir tipo B.'];
  call.status='Cerrada';call.deadline=null;
  call.description='Relación de aspirantes para contrataciones temporales de servicios múltiples, aprobada el 7 de octubre de 2026. Las bases fijan diez días naturales desde la publicación en el BON, sin una fecha absoluta en las bases; la página municipal publica fases posteriores. No se asigna un número de plazas a la lista.';
  call.topics=topics;call.syllabusUrl=BASES;
  call.sourceHash=hash(html+BASES_HASH+BON_HASH);
  call.documents=[{title:'Bases y anexo II · servicios múltiples 2026',url:BASES,kind:'bases',checkedAt:now,sha256:BASES_HASH}];
  return callSchema.parse(call);
}

export async function scrapeMirandaDeArgaServices2026(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(PAGE),bases=await pdfText(client,BASES),bon=await client.get(BON);
  if(!bon.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('El anuncio BON no contiene un PDF');
  return [parseMirandaDeArgaServices2026(html,bases.text,bases.sha256,hash(bon.body),now)];
}
