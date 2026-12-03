import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='amurrio-sports-2025';
export const INDEX='https://udala.amurrio.eus/cas/servicios/empleo/ofertas-publicas-de-empleo/1835-convocatoria-2024-2025';
export const DETAIL='https://udala.amurrio.eus/cas/servicios/empleo/ofertas-publicas-de-empleo/105-convocatorias-de-ofertas-publicas-de-empleo/1835-convocatoria-2024-2025/1830-una-tecnico-o-tecnica-de-deportes-de-escala-de-administracion-especial-subescala-tecnica-grupo-a2-a-turno-libre';
export const BASES='https://udala.amurrio.eus/images/docs/pdf/Empleo20242025/BOTHA_22_09_2025.pdf';

function linked(html:string,base:string,target:string):boolean{
  const $=load(html);
  return $('a[href]').toArray().some(node=>{
    try{return new URL($(node).attr('href')!,base).href===target;}catch{return false;}
  });
}

export function parseAmurrioSports2025(indexHtml:string,detailHtml:string,basesText:string,basesHash:string,now:string):Call{
  const index=clean(load(indexHtml)('body').text());
  const detail=clean(load(detailHtml)('body').text());
  const bases=clean(basesText);
  if(!linked(indexHtml,INDEX,DETAIL)||!linked(indexHtml,INDEX,BASES)
    ||!index.includes('Una técnico o técnica de deportes')
    ||!detail.includes('Resultados definitivos del segundo ejercicio del proceso selectivo para la provisión de una plaza de técnico/-a de Deportes')
    ||!bases.includes('AYUNTAMIENTO DE AMURRIO')
    ||!bases.includes('2025-02623')
    ||!bases.includes('UNA PLAZA DE TÉCNICO/A DE DEPORTES')
    ||!bases.includes('Una de técnica/o de Deportes con perfil lingüístico 3 de carácter preceptivo')
    ||!bases.includes('Titulación: titulación universitaria de grado o equivalente.')
    ||!bases.includes('Permiso de conducir B.')
    ||!bases.includes('TEMARIO DE TÉCNICO/A DEPORTES'))
    throw new Error('Amurrio: la convocatoria deportiva o sus bases han cambiado');

  const call=baseCall(SOURCE,DETAIL,now,'Euskadi');
  call.id=stableId(SOURCE,'2025-tecnico-deportes-turno-libre');
  call.title='Técnico/a de Deportes · OEP 2025';
  call.organization='Ayuntamiento de Amurrio';call.location='Amurrio';call.province='Araba / Álava';
  call.category='Servicios';call.group='A2';call.places=1;
  call.educationText='Titulación universitaria de grado o equivalente.';
  call.acceptedQualifications=['grado'];
  call.language=null;call.languageStatus='unknown';
  call.requirements=[call.educationText,'Permiso de conducir B.','Perfil lingüístico 3 de euskera, preceptivo.'];
  call.status='Cerrada';call.deadline=null;
  call.description='Concurso-oposición de turno libre. La página municipal publica resultados definitivos del segundo ejercicio, por lo que la inscripción de esta convocatoria histórica está cerrada. Las bases incluyen el temario; el perfil lingüístico se conserva literalmente sin equipararlo aquí a un nivel MCER. Este conector no cubre las otras plazas de la OEP ni convocatorias posteriores.';
  call.syllabusUrl=BASES;
  call.documents=[{title:'BOTHA 2025-02623 · convocatoria, bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(indexHtml+detailHtml+basesHash);
  return callSchema.parse(call);
}

export async function scrapeAmurrioSports2025(client:OfficialClient,now:string):Promise<Call[]>{
  const index=await client.text(INDEX);
  const detail=await client.text(DETAIL);
  const bases=await pdfText(client,BASES);
  return [parseAmurrioSports2025(index,detail,bases.text,bases.sha256,now)];
}
