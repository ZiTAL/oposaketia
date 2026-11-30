import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const CASTEJON_NOTICE='https://www.castejon.com/noticias/convocada-plaza-de-arquitecto-a-tecnico-a-media-jornada-en-regimen-laboral-fijo/';
export const CASTEJON_BASES='https://bon.navarra.es/es/anuncio/-/texto/2026/52/21';

export function parseCastejonArchitect2026(noticeHtml:string,basesHtml:string,now:string):Call{
  const notice=load(noticeHtml);
  const linked=notice('a[href]').toArray().some(node=>{
    const href=notice(node).attr('href');
    try{return href&&new URL(href,CASTEJON_NOTICE).href===CASTEJON_BASES;}catch{return false;}
  });
  const $=load(basesHtml);
  const issuer=clean($('p.a-denominacion').first().text());
  const title=clean($('p.a-titulo').first().text());
  const header=$('h2').toArray().map(node=>clean($(node).text())).find(value=>value.startsWith('BOLETÍN Nº'))??'';
  const items=$('p[class^="foral-"]').toArray().map(node=>clean($(node).text())).filter(Boolean);
  const start=items.indexOf('ANEXO II.–TEMARIO');
  const normative=start<0?-1:items.indexOf('Parte 1.–Normativa.',start);
  const technical=start<0?-1:items.indexOf('Parte 2.–Temas técnicos.',start);
  const section=(from:number,to:number,label:string,count:number)=>{
    const topics=items.slice(from+1,to).filter(item=>/^\d{1,2}\.\s/.test(item));
    if(topics.length!==count||topics.some((topic,index)=>!topic.startsWith(`${index+1}. `)))throw new Error(`Castejón: ${label} programme changed`);
    return topics.map(topic=>`${label}: ${topic}`);
  };
  if(!linked||issuer!=='CASTEJÓN'||title!=='Oposición de una plaza de arquitecto/a técnico/a'
    ||!header.includes('52 - 12 de marzo de 2026')
    ||!items.some(item=>item.includes('plaza número 997'))
    ||!items.some(item=>item.includes('media jornada en régimen laboral fijo'))
    ||!items.some(item=>item.includes('será encuadrado en el nivel B'))
    ||!items.some(item=>item.includes('título universitario de grado que habilite para el ejercicio de la profesión regulada de arquitecto/a técnico/a'))
    ||!items.some(item=>item.includes('veinte días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra'))
    ||normative!==start+1||technical<=normative)throw new Error('Castejón architect notice or BON bases changed');
  const topics=[...section(normative,technical,'Normativa',35),...section(technical,items.length,'Técnicos',16)];
  if(!topics[34].includes('Planeamiento Municipal de Castejón')||!topics[50].includes('Mediciones y presupuestos'))throw new Error('Castejón architect programme identity changed');

  const call=baseCall('castejon-architect-2026',CASTEJON_NOTICE,now,'Navarra');
  call.id=stableId('castejon-architect-2026','2026-52-21-arquitecto-tecnico');
  call.title='Arquitecto/a técnico/a · media jornada';
  call.organization='Ayuntamiento de Castejón';call.location='Castejón';call.province='Navarra';
  call.category='Servicios';call.group='B';call.places=1;
  call.educationText='Grado habilitante para ejercer la profesión regulada de arquitecto/a técnico/a, Arquitectura Técnica o título equivalente.';
  call.acceptedQualifications=['grado'];
  call.deadline=null;call.status='Cerrada';call.languageStatus='known';
  call.requirements=[call.educationText];
  call.description='Plaza laboral fija a media jornada mediante oposición y lista derivada de contratación temporal. Las bases del BON de 12/03/2026 fijan 20 días naturales desde el día siguiente a la publicación. El anexo II contiene 35 temas normativos y 16 técnicos. La fecha absoluta de cierre y los documentos posteriores requieren revisión.';
  call.topics=topics;call.syllabusUrl=CASTEJON_BASES;call.sourceHash=hash(noticeHtml+basesHtml);
  call.documents=[{title:'BON 2026/52/21 · bases y temario',url:CASTEJON_BASES,kind:'bases',checkedAt:now,sha256:hash(basesHtml)}];
  return callSchema.parse(call);
}

export async function scrapeCastejonArchitect2026(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseCastejonArchitect2026(await client.text(CASTEJON_NOTICE),await client.text(CASTEJON_BASES),now)];
}
