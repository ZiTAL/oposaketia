import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,linkList,pdfText,stableId} from './shared';

const SOURCE='plentzia-auxiliar-2023';
export const PLENTZIA_STABILIZATION='https://www.plentzia.eus/es-ES/Tramites/Paginas/proceso-estabilizacion-empleo.aspx';
export const PLENTZIA_AUXILIAR='https://www.plentzia.eus/es-ES/Tramites/Paginas/ope-auxiliar-administrativo.aspx';
export const PLENTZIA_BOE='https://boe.es/boe/dias/2023/03/27/pdfs/BOE-A-2023-7772.pdf';
export const PLENTZIA_RESULTS='https://www.plentzia.eus/es-ES/Tramites/Documents/20240110-calificaciones-definitivas-auxiliar-administrativo-plentzia.pdf';
const BOE_SHA256='2ca08d953aa388a56bf998dd72281c7b996e970e99b2364c3649a8d576c8bfcf';
const RESULTS_SHA256='032eb438f74ca34b43b4dfc7070237f64f9938e3bf68b5754bf5b333ae2aaede';

export function parsePlentziaAuxiliar2023(indexHtml:string,detailHtml:string,boeText:string,boeHash:string,resultsText:string,resultsHash:string,now:string):Call{
  const index=load(indexHtml),detail=load(detailHtml);
  const indexed=linkList(index,'a[href]',PLENTZIA_STABILIZATION).some(link=>link.url===PLENTZIA_AUXILIAR&&link.title==='Documentación');
  const links=linkList(detail,'a[href]',PLENTZIA_AUXILIAR);
  const resultsLinked=detail('a[href]').toArray().some(node=>{
    const raw=detail(node).attr('href');
    return raw && new URL(raw,PLENTZIA_AUXILIAR).href.replace(/^http:/,'https:')===PLENTZIA_RESULTS;
  });
  const content=clean(detail('body').text().replace(/[\u200b-\u200d\ufeff]/g,' '));
  if(!indexed||!links.some(link=>link.url===PLENTZIA_BOE)||!resultsLinked
    ||!content.includes('Auxiliar administrativo/a')
    ||!/Fecha inicio:\s*28\/03\/2023\s*Fecha fin:\s*27\/04\/2023/i.test(content)
    ||boeHash!==BOE_SHA256||resultsHash!==RESULTS_SHA256
    ||!/Dos plazas de Auxiliar Administrativo[\s\S]{0,180}turno libre/i.test(boeText)
    ||!/Ayuntamiento de Plentzia \(Bizkaia\)/.test(boeText)
    ||!/DOS\s+PLAZAS\s+DE\s+AUXILIAR/i.test(clean(resultsText)))
    throw new Error('Plentzia auxiliary administrative call or official documents changed');
  const call=baseCall(SOURCE,PLENTZIA_AUXILIAR,now,'Euskadi');
  call.id=stableId(SOURCE,'auxiliar-administrativo-estabilizacion-2023');
  call.title='Auxiliar Administrativo/a · estabilización 2023';
  call.organization='Ayuntamiento de Plentzia';call.location='Plentzia';call.province='Bizkaia';
  call.category='Administración';call.group='Sin clasificar';call.places=2;
  call.status='Cerrada';call.deadline='2023-04-27';
  call.educationText='Titulación no extraída: el enlace municipal a las bases BOB no entrega un PDF en esta revisión.';
  call.description='Convocatoria de estabilización de 2023 para dos plazas de Auxiliar Administrativo/a por concurso y turno libre. La ficha municipal fija la inscripción del 28 de marzo al 27 de abril de 2023. El expediente contiene calificaciones definitivas. El enlace municipal a las bases BOB devuelve HTML en la revisión actual; consulta el BOE y la ficha oficial, y verifica las bases antes de usar sus requisitos.';
  call.documents=[
    {title:'BOE-A-2023-7772 · anuncio de convocatoria',url:PLENTZIA_BOE,kind:'guia',checkedAt:now,sha256:boeHash},
    {title:'Calificaciones definitivas · enero de 2024',url:PLENTZIA_RESULTS,kind:'calendario',checkedAt:now,sha256:resultsHash},
  ];
  call.sourceHash=hash(indexHtml+detailHtml+boeHash+resultsHash);
  return callSchema.parse(call);
}

export async function scrapePlentziaAuxiliar2023(client:OfficialClient,now:string):Promise<Call[]>{
  const index=await client.text(PLENTZIA_STABILIZATION);
  const detail=await client.text(PLENTZIA_AUXILIAR);
  const boe=await pdfText(client,PLENTZIA_BOE);
  const results=await pdfText(client,PLENTZIA_RESULTS);
  return [parsePlentziaAuxiliar2023(index,detail,boe.text,boe.sha256,results.text,results.sha256,now)];
}
