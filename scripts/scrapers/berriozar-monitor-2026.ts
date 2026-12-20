import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='berriozar-monitor-2026';
export const NOTICE='https://www.berriozar.es/noticias/convocatoria-para-la-constitucion-de-una-lista-relacion-de-aspirantes-a-la-contratacion-temporal-del-puesto-de-monitorado-de-tiempo-libre-con-destino-a-la-empresa-publica-usalanda-gestion-publica-s-2/';
export const BASES='https://www.berriozar.es/wp-content/uploads/2026/05/Convocatoria-monitorado-castellano-2026.pdf';
export const BASES_LINK=`${NOTICE}convocatoria-monitorado-castellano-2026/`;
const BASES_HASH='eb5d42d5a2e4176420c16a45608ab68b7b28949b767f027284c7b2866a1709f4';

export function parseBerriozarMonitor2026(noticeHtml:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(noticeHtml);
  const notice=clean($('body').text()),bases=clean(basesText);
  const linked=$('a[href]').toArray().some(node=>clean($(node).text())==='Bases de la convocatoria de castellano'
    &&new URL($(node).attr('href')!,NOTICE).href===BASES_LINK);
  if(!linked||!notice.includes('MONITORADO DE TIEMPO LIBRE con destino a la empresa pública USALANDA')
    ||!notice.includes('del 1 al 5 de junio')||!notice.includes('Resultados definitivos del proceso selectivo (castellano)')
    ||basesHash!==BASES_HASH
    ||!bases.includes('MONITORADO DE TIEMPO LIBRE EN CASTELLANO')
    ||!bases.includes('USALANDA GESTIÓN PÚBLICA, S.L.')
    ||!bases.includes('título de monitora de')||!bases.includes('tiempo libre o equivalente')
    ||!bases.includes('desde el 1 de junio hasta el 5 de junio de 2026')
    ||!bases.includes('ANEXO 3 - 3 ERANSKINA TEMARIO'))
    throw new Error('Berriozar: revisar la convocatoria de monitorado en castellano y sus bases');

  const call=baseCall(SOURCE,NOTICE,now,'Navarra');
  call.id=stableId(SOURCE,'usalanda-monitorado-castellano-2026');
  call.title='Monitorado de tiempo libre en castellano · lista 2026';
  call.organization='Usalanda Gestión Pública, S.L.';call.location='Berriozar';call.province='Navarra';
  call.category='Servicios';call.group='Sin clasificar';call.places=null;
  call.educationText='Título de monitor/a de tiempo libre o equivalente, o alguna de las titulaciones alternativas de la base 2 (animación sociocultural y turística o sociodeportiva, educación infantil o social, integración social, o formación en campos afines).';
  call.acceptedQualifications=[];
  call.requirements=['Tener cumplidos 18 años.',call.educationText,'Consulta la base 2 para las condiciones precisas de las titulaciones alternativas.'];
  call.deadline='2026-06-05';call.status='Cerrada';call.syllabusUrl=BASES;call.topics=[];
  call.description='Lista subsidiaria para contratación fija-discontinua y temporal en la empresa pública Usalanda. El plazo del 1 al 5 de junio de 2026 terminó y la página municipal publica resultados definitivos. El euskera se puntúa como mérito en esta variante en castellano. El anexo 3 contiene un temario bilingüe a dos columnas que no se extrae. No se publican plazas concretas ni se verifica la vigencia actual de la lista; no cubre la variante en euskera ni otros procesos de Berriozar.';
  call.documents=[{title:'Usalanda · bases del monitorado en castellano 2026',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(noticeHtml+basesHash);
  return callSchema.parse(call);
}

export async function scrapeBerriozarMonitor2026(client:OfficialClient,now:string):Promise<Call[]> {
  const notice=await client.text(NOTICE),bases=await pdfText(client,BASES_LINK);
  return [parseBerriozarMonitor2026(notice,bases.text,bases.sha256,now)];
}
