import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='uztarroz-services-2026';
export const NOTICE='https://uztarroz.es/2026/04/16/concurso-oposicion-para-creacion-de-listas-de-contratacion-puesto-de-servicios-multiples/';
export const BASES='https://uztarroz.es/wp-content/uploads/2026/04/CONVOCATORIA-SERV.MULTIPLES.-UZTARROZ.pdf';
export const BON='https://bon.navarra.es/es/anuncio/-/texto/2026/73/18';

export function parseUztarrozServices2026(noticeHtml:string,bonHtml:string,basesText:string,basesHash:string,now:string):Call{
  const notice=load(noticeHtml),bon=load(bonHtml);
  const noticeLinks=notice('article a[href]').toArray().map(node=>notice(node).attr('href'));
  const bulletin=clean(bon('body').text()),bases=clean(basesText);
  const annex=basesText.match(/ANEXO II[.\s–-]*TEMARIO([\s\S]*)/i)?.[1]??'';
  const topics=[...annex.matchAll(/Tema\s+(\d+)[.\s–-]+([\s\S]*?)(?=\s*Tema\s+\d+[.\s–-]+|\s*$)/gi)]
    .map(match=>({number:Number(match[1]),text:clean(match[2])}));
  if(!clean(notice('article').text()).includes('CONCURSO-OPOSICIÓN PARA CREACIÓN DE LISTAS DE CONTRATACIÓN PUESTO DE SERVICIOS MÚLTIPLES')
    ||!noticeLinks.includes(BASES)||!noticeLinks.includes(BON)
    ||clean(bon('p.a-denominacion').first().text())!=='UZTÁRROZ'
    ||!clean(bon('h2').first().text()).includes('BOLETÍN Nº 73 - 16 de abril de 2026')
    ||!bulletin.includes('Código del anuncio: L2605351')
    ||!bulletin.includes('listas de contratación del puesto de trabajo de servicios múltiples')
    ||!bases.includes('El Pleno del Ayuntamiento de Uztárroz/Uztarroze')
    ||!bases.includes('Graduado Escolar, Graduado en ESO, Formación Profesional de primer grado o equivalente')
    ||!bases.includes('Disponer del permiso de conducir de la clase B')
    ||!bases.includes('7 días naturales, contados a partir del día siguiente')
    ||topics.length!==12||topics.some((topic,index)=>topic.number!==index+1)
    ||!topics[0].text.startsWith('Conocimientos de soldadura')
    ||!topics[11].text.startsWith('Uztárroz / Uztarroze: ubicación'))
    throw new Error('Uztarrozeko udal-deialdia, BON iragarkia edo oinarriak aldatu dira');

  const call=baseCall(SOURCE,NOTICE,now,'Navarra');
  call.id=stableId(SOURCE,'2026-73-18');
  call.title='Servicios múltiples · lista de contratación temporal';
  call.organization='Ayuntamiento de Uztárroz / Uztarroze';
  call.location='Uztárroz / Uztarroze';call.province='Navarra';
  call.category='Servicios';call.group='E';call.places=null;
  call.educationText='Graduado Escolar, Graduado en ESO, Formación Profesional de primer grado o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[call.educationText,'Permiso de conducir de la clase B.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición para constituir una lista de contratación laboral temporal a jornada completa. El BON 73/2026 establece siete días naturales desde el día siguiente a su publicación; no se calcula un último día absoluto. La lista tiene una vigencia prevista de cinco años, que no equivale a una inscripción abierta. No se publica un número de plazas.';
  call.topics=topics.map(topic=>topic.text);call.syllabusUrl=BASES;
  call.sourceHash=hash(noticeHtml+bonHtml+basesHash);
  call.documents=[
    {title:'Bases municipales y anexo II · 2026',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
  ];
  return callSchema.parse(call);
}

export async function scrapeUztarrozServices2026(client:OfficialClient,now:string):Promise<Call[]>{
  const notice=await client.text(NOTICE),bon=await client.text(BON),bases=await pdfText(client,BASES);
  return [parseUztarrozServices2026(notice,bon,bases.text,bases.sha256,now)];
}
