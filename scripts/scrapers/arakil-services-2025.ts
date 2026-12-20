import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='arakil-services-2025';
export const NOTICE='https://arakil.eus/noticias_albisteak/convocatoria-para-puesto-de-servicios-multiples/';
export const BASES='https://arakil.eus/wp-content/uploads/2025/05/CONVOCATORIA-SERVICIOS-MULTIPLES-2025.pdf';
export const LIST='https://arakil.eus/wp-content/uploads/2025/05/DECRETO-2025-0120-Resolucion-constitucion-lista-servicios-multiples-2025.pdf';
const BASES_HASH='d6775aa50b41cfa0260b295fea8c5450c24b0d3dae093b01ad881ea5628a91ea';
const LIST_HASH='c462750211a44d1baee6a0cc5911851cbbfd34d2b7394924bb5d1fa4d19c9bb2';

export function parseArakilServices2025(noticeHtml:string,basesText:string,basesHash:string,listText:string,listHash:string,now:string):Call{
  const $=load(noticeHtml);
  const article=clean($('.et_pb_post_content').first().text());
  const links=$('.et_pb_post_content a[href]').toArray().map(node=>new URL($(node).attr('href')!,NOTICE).href);
  const bases=clean(basesText.normalize('NFKC'));
  const list=clean(listText.normalize('NFKC'));
  if(clean($('h1.entry-title').first().text())!=='CONVOCATORIA PARA PUESTO DE SERVICIOS MÚLTIPLES'
    ||!article.includes('contratación temporal en el puesto de servicios múltiples del Ayuntamiento de Arakil')
    ||!links.includes(BASES)||!links.includes(LIST)
    ||basesHash!==BASES_HASH||listHash!==LIST_HASH
    ||!bases.includes('AYUNTAMIENTO DE ARAKIL')
    ||!bases.includes('contratación temporal como empleado/a de servicios múltiples del Ayuntamiento de Arakil')
    ||!bases.includes('Nivel D de las Administraciones Públicas de Navarra')
    ||!bases.includes('Graduado Escolar, Formación Profesional de primer grado o equivalente')
    ||!bases.includes('nivel de conocimiento B1 de euskera')
    ||!bases.includes('carnet de conducir B')
    ||!bases.includes('El plazo de presentación de solicitudes finalizará el día 21 de mayo de 2025')
    ||!bases.includes('La puntuación máxima total del concurso-oposición será de 100 puntos')
    ||!list.includes('CONSTITUYE LA RELACIÓN DE ASPIRANTES AL DESEMPEÑO, MEDIANTE CONTRATACIÓN TEMPORAL, DEL PUESTO DE SERVICIOS MÚLTIPLES')
    ||!list.includes('Fecha Firma: 28/05/2025'))
    throw new Error('Arakilgo 2025eko deialdia edo hautagaien zerrenda berrikusi behar da');

  const call=baseCall(SOURCE,NOTICE,now,'Navarra');
  call.id=stableId(SOURCE,'2025-services-temporary-list');
  call.title='Servicios múltiples · lista de contratación temporal 2025';
  call.organization='Ayuntamiento de Arakil';call.location='Arakil';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=null;
  call.educationText='Graduado Escolar, Formación Profesional de primer grado o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.language={name:'euskera',level:'B1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Euskera B1 o titulación equivalente.','Carnet de conducir B.'];
  call.deadline='2025-05-21';call.status='Cerrada';
  call.description='Lista para futuras contrataciones temporales, mediante concurso-oposición. Las bases fijan el 21/05/2025 como fin de solicitudes y el Ayuntamiento constituyó la lista el 28/05/2025. No se anuncia un número fijo de plazas. La vigencia actual de la lista no está confirmada. La prueba es teórico-práctica, sin temario enumerado.';
  call.sourceHash=hash(noticeHtml+basesHash+listHash);
  call.documents=[{title:'Ayuntamiento de Arakil · convocatoria y bases de servicios múltiples 2025',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  return callSchema.parse(call);
}

export async function scrapeArakilServices2025(client:OfficialClient,now:string):Promise<Call[]>{
  const notice=await client.text(NOTICE);
  const bases=await pdfText(client,BASES);
  const list=await pdfText(client,LIST);
  return [parseArakilServices2025(notice,bases.text,bases.sha256,list.text,list.sha256,now)];
}
