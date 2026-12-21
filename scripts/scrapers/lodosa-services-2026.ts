import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,pdfText,stableId} from './shared';

const SOURCE='lodosa-services-2026';
export const NOTICE='https://www.lodosa.es/empleo-publico/coconvocatoria-peon-servicios-multiples-nivel-d/';
export const BASES='https://www.lodosa.es/wp-content/uploads/2026/08/Bases-empleado-servicios-multiples-nivel-D.pdf';
const BASES_HASH='f908435773387717b96617e2b40b21f47040e36fd6010edbe8e47ee226dd6783';

export function parseLodosaServices2026(noticeHtml:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(noticeHtml),notice=clean($('body').text()),bases=clean(basesText);
  const linked=$('a[href]').toArray().some(node=>clean($(node).text())==='BASES'
    &&new URL($(node).attr('href')!,NOTICE).href===BASES);
  if(!linked||!notice.includes('FINALIZADO / Convocatoria para la constitución de una relación de aspirantes')
    ||!notice.includes('Peón Servicios Múltiples (Nivel D) al servicio del Ayuntamiento de Lodosa')
    ||!notice.includes('7 días naturales')||!notice.includes('hasta el 7 de septiembre inclusive')
    ||basesHash!==BASES_HASH
    ||!bases.includes('Peón Servicios Múltiples (Nivel D) al servicio del Ayuntamiento de Lodosa')
    ||!bases.includes('mediante el sistema de oposición')
    ||!bases.includes('Título de graduado en E.S.O., graduado escolar, formación profesional básica o formación profesional de primer grado o título equivalente')
    ||!bases.includes('carnet de conducir B1')
    ||!bases.includes('plazo de siete días hábiles')
    ||!bases.includes('Anexo II. TEMARIO'))
    throw new Error('Lodosa: revisar el aviso de servicios múltiples y sus bases');

  const call=baseCall(SOURCE,NOTICE,now,'Navarra');
  call.id=stableId(SOURCE,'peon-servicios-multiples-nivel-d-2026');
  call.title='Peón/a de servicios múltiples · lista temporal 2026';
  call.organization='Ayuntamiento de Lodosa';call.location='Lodosa';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=null;
  call.educationText='Graduado en ESO, graduado escolar, formación profesional básica o formación profesional de primer grado (FP1), o título equivalente.';
  call.acceptedQualifications=educationIds(call.educationText);
  call.requirements=[call.educationText,'Carnet de conducir B1, según la base 2.1.f.','Consultar la base 2 para los demás requisitos de acceso.'];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;call.topics=[];
  call.description='Lista de aspirantes para contrataciones temporales, sin número de plazas determinado. El aviso municipal indica siete días naturales y el 7 de septiembre de 2026; las bases indican siete días hábiles desde la publicación en el BON. Se conserva el desacuerdo sin fijar una fecha de cierre. El aviso marca el procedimiento finalizado y publica resultados y la resolución de la lista. El anexo II de las bases contiene cinco temas, no transcritos aquí. Sólo se cubre este proceso; la vigencia actual de la lista y otras convocatorias municipales no se verifican.';
  call.documents=[{title:'Lodosa · bases de servicios múltiples nivel D 2026',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(noticeHtml+basesHash);
  return callSchema.parse(call);
}

export async function scrapeLodosaServices2026(client:OfficialClient,now:string):Promise<Call[]> {
  const notice=await client.text(NOTICE),bases=await pdfText(client,BASES);
  return [parseLodosaServices2026(notice,bases.text,bases.sha256,now)];
}
