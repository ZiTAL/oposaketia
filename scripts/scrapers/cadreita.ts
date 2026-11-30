import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

export const CADREITA_NOTICE='https://cadreita.es/anuncio-convocatoria-seleccion-de-personal-encargado-de-brigada-municipal/';
export const CADREITA_BASES='https://cadreita.es/wp-content/uploads/Bases-de-la-convocatoria-Encargado-Brigada-Cadreita-1.pdf';
export const CADREITA_BANDO='https://cadreita.es/wp-content/uploads/Bando-lista-contratacion-temporal-encargado.pdf';

export function parseCadreita(noticeHtml:string,basesText:string,basesHash:string,bandoText:string,bandoHash:string,now:string):Call{
  const $=load(noticeHtml);
  const links=$('a[href]').toArray().map(node=>{
    const href=$(node).attr('href');
    try{return href?new URL(href,CADREITA_NOTICE).href:null;}catch{return null;}
  });
  const page=clean($('body').text());
  const bases=clean(basesText);
  const bando=clean(bandoText);
  if(!page.includes('Encargado de Brigada Municipal')
    ||!links.includes(CADREITA_BASES)||!links.includes(CADREITA_BANDO)
    ||!bases.includes('UNA PLAZA DE ENCARGADO DE BRIGADA DEL AYUNTAMIENTO DE CADREITA')
    ||!bases.includes('concurso- oposición')
    ||!bases.includes('título de Bachiller, del título de FPII')
    ||!bases.includes('carnet de conducir, clase B1')
    ||!bando.includes('12 de noviembre de 2024'))
    throw new Error('Cadreitako deialdia, oinarriak edo bandoa aldatu dira');

  const annex=basesText.split(/ANEXO II\s*\n/i)[1];
  const topics=annex?.split(/\n\s*(?=\d{1,2}\.\s*[-–]?\s*)/).map(part=>clean(part).replace(/^(\d{1,2})\.\s*[-–]?\s*/,'$1. ')).filter(part=>/^\d{1,2}\. /.test(part))??[];
  if(topics.length!==14||topics.some((topic,i)=>!topic.startsWith(`${i+1}. `)))
    throw new Error('Cadreitako II. eranskineko 14 gaiak ezin dira egiaztatu');

  const call=baseCall('cadreita',CADREITA_NOTICE,now,'Navarra');
  call.id=stableId('cadreita','2024-10-31-encargado-brigada-temporal');
  call.title='Encargado de brigada · contratación temporal';
  call.organization='Ayuntamiento de Cadreita';call.location='Cadreita';call.province='Navarra';
  call.category='Servicios';call.group='C';call.places=1;
  call.educationText='Bachiller, FPII en las especialidades enumeradas en las bases o titulación equivalente.';
  call.acceptedQualifications=['bachiller','fp-superior'];
  call.deadline='2024-11-12';call.status='Cerrada';
  call.requirements=[call.educationText,'Carnet de conducir clase B1, según las bases.'];
  call.description='Concurso-oposición para una plaza temporal de encargado de brigada. La lista de aprobados puede utilizarse para sustituciones posteriores; el plazo publicado en el bando terminó en 2024.';
  call.topics=topics;call.syllabusUrl=CADREITA_BASES;
  call.sourceHash=hash(noticeHtml+basesHash+bandoHash);
  call.documents=[
    {title:'Bases municipales y anexo II · 14 temas',url:CADREITA_BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'Bando municipal · plazo de 12/11/2024',url:CADREITA_BANDO,kind:'guia',checkedAt:now,sha256:bandoHash},
  ];
  return callSchema.parse(call);
}

export async function scrapeCadreita(client:OfficialClient,now:string):Promise<Call[]>{
  const notice=await client.text(CADREITA_NOTICE);
  const bases=await pdfText(client,CADREITA_BASES);
  const bando=await pdfText(client,CADREITA_BANDO);
  return [parseCadreita(notice,bases.text,bases.sha256,bando.text,bando.sha256,now)];
}
