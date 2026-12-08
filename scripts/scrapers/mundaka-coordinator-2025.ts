import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='mundaka-coordinator-2025';
export const MUNDAKA_LIST='https://www.mundaka.eus/es-ES/Tramites/Paginas/proceso-estabilizacion-empleo.aspx';
export const MUNDAKA_NOTICE='https://www.mundaka.eus/es-ES/Tramites/Documents/20251111-anuncio-bob-6482-cas.pdf';
export const MUNDAKA_BASES='https://www.mundaka.eus/es-ES/Tramites/Documents/20251111-bases-especificas.pdf';
const NOTICE_SHA256='ae15f649d41cc98a8edb5b144e4e14f9e7ac15b9e899316b0d2f70d29db75359';
const BASES_SHA256='ff143ece5000a27e85d6cbd36e3f81c7a03e1fce8f85a547d88ebe2bda21dfac';

export function parseMundakaCoordinator2025(html:string,noticeText:string,noticeHash:string,basesText:string,basesHash:string,now:string):Call{
  const $=load(html);
  const heading=$('h4').filter((_,node)=>clean($(node).text())==='Convocatoria actual');
  const section=heading.nextAll('div').first();
  const links=section.find('a[href]');
  const hasLink=(url:string,label:string)=>links.toArray().some(node=>{
    const raw=$(node).attr('href');
    return raw && new URL(raw,MUNDAKA_LIST).href.replace(/^http:/,'https:')===url && clean($(node).text())===label;
  });
  if(heading.length!==1||!/^\[1 plaza\] Coordinador\/a cultural deportivo\/a/i.test(clean(section.text()))
    ||!clean(section.text()).includes('Fecha inicio:02/12/2025')
    ||!clean(section.text()).includes('Fecha fin: 31/12/2025')
    ||!hasLink(MUNDAKA_NOTICE,'Anuncio BOB')||!hasLink(MUNDAKA_BASES,'Bases específicas')
    ||noticeHash!==NOTICE_SHA256||basesHash!==BASES_SHA256
    ||!clean(noticeText).includes('Ayuntamiento de Mundaka')
    ||!clean(noticeText).includes('una plaza de Coordinador/a Cultural Deportivo')
    ||!clean(basesText).includes('Se convoca 1 plaza de COORDINADOR/A')
    ||!clean(basesText).includes('titulación de Bachiller / FPII o equivalente'))
    throw new Error('Mundakako deialdia edo oinarri ofizialak aldatu dira');
  const call=baseCall(SOURCE,MUNDAKA_LIST,now,'Euskadi');
  call.id=stableId(SOURCE,'coordinador-cultural-deportivo-2025');
  call.title='Coordinador/a cultural deportivo/a (2025)';
  call.organization='Ayuntamiento de Mundaka';call.location='Mundaka';call.province='Bizkaia';
  call.places=1;call.status='Cerrada';call.deadline='2025-12-31';
  call.description='Una plaza de turno libre por concurso de méritos en el proceso de estabilización. El plazo municipal terminó el 31/12/2025, aunque la página siga titulando el bloque «Convocatoria actual». Consulta las bases completas para los requisitos; este registro no acredita una vacante vigente.';
  call.documents=[
    {title:'Anuncio y bases · BOB 224/2025',url:MUNDAKA_NOTICE,kind:'bases',checkedAt:now,sha256:noticeHash},
    {title:'Bases específicas',url:MUNDAKA_BASES,kind:'bases',checkedAt:now,sha256:basesHash},
  ];
  call.sourceHash=hash(html+noticeHash+basesHash);
  return callSchema.parse(call);
}

export async function scrapeMundakaCoordinator2025(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(MUNDAKA_LIST);
  const notice=await pdfText(client,MUNDAKA_NOTICE);
  const bases=await pdfText(client,MUNDAKA_BASES);
  return [parseMundakaCoordinator2025(html,notice.text,notice.sha256,bases.text,bases.sha256,now)];
}
