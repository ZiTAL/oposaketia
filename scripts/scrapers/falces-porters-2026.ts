import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

export const FALCES_PAGE='https://www.falces.org/plazas-eventuales-de-portero-a-para-las-piscinas-municipales-de-falces/';
export const FALCES_NOTICE='https://www.falces.org/2020/wp-content/uploads/2026/05/Comunicacion_cartel-oferta-empleo-porteros.pdf';

export function parseFalcesPorters(page:string,pdf:string,sha256:string,now:string):Call{
  const $=load(page);
  const heading='Plazas eventuales de portero/a para las piscinas municipales de Falces';
  const pageText=clean($('body').text());
  const body=clean(pdf);
  if(clean($('h1').first().text())!==heading
    ||!$('a[href]').toArray().some(node=>new URL($(node).attr('href')!,FALCES_PAGE).href===FALCES_NOTICE)
    ||!pageText.includes('Inscríbete antes del lunes 18 de mayo')
    ||!body.includes('EL AYUNTAMIENTO DE FALCES CONVOCA')
    ||!body.includes('3 PLAZAS EVENTUALES DE PORTERO/A')
    ||!body.includes('PARA LAS PISCINAS MUNICIPALES DE DE FALCES')
    ||!body.includes('Fecha Firma: 12/05/2026')
    ||!body.includes('Estar desempleado e inscrito en el SNE con la ocupación de peón')
    ||!body.includes('en 2024, 2025 ni 2026 al amparo de una convocatoria análoga')
    ||!body.includes('Tener el domicilio en Falces')
    ||!body.includes('Estudios mínimos: Graduado Escolar')
    ||!body.includes('No hallarse inhabilitado ni suspendido para el ejercicio de las funciones públicas')
    ||!body.includes('Duración estimada del contrato: Del 08/06/2026 al 13/09/2026')
    ||!body.includes('hasta el lunes 18/05/2026 (inclusive)')
    ||!body.includes('matemáticas, ortografía, informática (Windows, correo electrónico, Office, Internet,'))
    throw new Error('Falcesko 2026ko udal-iragarkia edo PDFa aldatu da');

  const call=baseCall('falces-porters-2026',FALCES_PAGE,now,'Navarra');
  call.id=stableId('falces-porters-2026','2026-piscinas-porteros');
  call.title='Portero/a de piscinas municipales · 3 plazas eventuales';
  call.organization='Ayuntamiento de Falces';call.location='Falces';call.province='Navarra';
  call.category='Servicios';call.places=3;
  call.educationText='Graduado Escolar o equivalente.';call.acceptedQualifications=['eso'];
  call.requirements=[call.educationText,'Desempleo e inscripción en el SNE con la ocupación de peón en el momento de la contratación, según el cartel.','Domicilio en Falces.','No haber sido contratado durante tres o más meses por una entidad local de Navarra en 2024, 2025 o 2026 al amparo de convocatoria análoga.','No estar inhabilitado, suspendido ni separado de una Administración Pública.'];
  call.status='Cerrada';call.deadline='2026-05-18';call.languageStatus='unknown';
  call.description='Contratación temporal para las piscinas municipales, prevista del 08/06/2026 al 13/09/2026. El anuncio indica examen teórico-práctico y un plazo de inscripción ya terminado. El cartel menciona la ocupación de peón como requisito en el SNE y la de portero/taquillero en el párrafo de inscripción por correo; se conserva esa diferencia. El correo se dirige a quienes no figuran en la segunda ocupación.';
  call.topics=['Matemáticas','Ortografía','Informática (Windows, correo electrónico, Office, Internet y hardware)'];call.syllabusUrl=FALCES_NOTICE;
  call.sourceHash=hash(page+sha256);call.documents=[{title:'Cartel municipal de la convocatoria · 12/05/2026',url:FALCES_NOTICE,kind:'guia',checkedAt:now,sha256}];
  return callSchema.parse(call);
}

export async function scrapeFalcesPorters(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(FALCES_PAGE);
  const pdf=await pdfText(client,FALCES_NOTICE);
  return [parseFalcesPorters(page,pdf.text,pdf.sha256,now)];
}
