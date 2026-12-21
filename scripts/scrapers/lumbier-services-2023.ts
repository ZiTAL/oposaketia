import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,pdfText,stableId} from './shared';

const SOURCE='lumbier-services-2023';
export const NOTICE='https://lumbier.com/convocatoria-para-la-provision-mediante-concurso-oposicion-de-una-plaza-de-empleado-a-de-servicios-multiples/';
export const BASES='https://lumbier.com/wp-content/uploads/2023/08/Convocatoria-contratacion-temporal-servicios-multiples.pdf';
export const BASES_SHA256='7c80460c7184701b90fbf15e1b45444b5e1cfb265b6dfadf2db42dd5c205f178';

export function parseLumbierServices2023(html:string,pdf:string,sha256:string,now:string):Call{
  const $=load(html);
  const main=$('main');
  const noticeText=clean(main.text());
  const linkedBases=main.find('a[href]').filter((_,node)=>new URL($(node).attr('href')!,NOTICE).href===BASES);
  const text=clean(pdf);
  const syllabus=pdf.split(/ANEXO II\s+TEMARIO/)[1]?.split(/ANEXO III:\s*BAREMO DE MÉRITOS/)[0]??'';
  const topics=[...syllabus.matchAll(/Tema\s+(\d+)\.[–-]\.?(.*?)(?=Tema\s+\d+\.[–-]|$)/gs)]
    .map((match)=>({number:Number(match[1]),text:clean(match[2]
      .replace(/Calle Mayor, 46[\s\S]*?ayuntamiento@lumbier\.es/g,' ')
      .replace(/Bases convocatoria servicios múltiples temporal\s+\d+/g,' '))}));
  const education='Bachillerato, Formación Profesional de segundo grado o equivalente';
  if(sha256!==BASES_SHA256
    ||!noticeText.includes('Convocatoria para la provisión, mediante concurso-oposición, de una plaza de empleado/a de servicios múltiples')
    ||linkedBases.length!==1
    ||!text.includes('servicios múltiples nivel C para el Ayuntamiento de Lumbier')
    ||!text.includes('constituir una relación de aspirantes a desempeñar el puesto de trabajo de servicios múltiples, nivel C')
    ||!text.includes(education)
    ||!text.includes('Estar en posesión del permiso de conducir vehículos de la clase B')
    ||!text.includes('hasta las 14:00 horas del día 29 de agosto de 2023')
    ||topics.length!==15
    ||topics.some((topic,index)=>topic.number!==index+1)
    ||!topics[0].text.startsWith('Lumbier: Población y geografía')
    ||!topics[14].text.startsWith('Plantaciones de árboles, arbustos, setos'))
    throw new Error('Lumbier 2023 services notice or bases need review');

  const call=baseCall(SOURCE,NOTICE,now,'Navarra');
  call.id=stableId(SOURCE,'2023-temporary-services-list');
  call.title='Servicios múltiples · lista de contratación temporal';
  call.organization='Ayuntamiento de Lumbier';call.location='Lumbier';call.province='Navarra';
  call.category='Servicios';call.group='C';call.places=null;
  call.educationText=education;call.acceptedQualifications=educationIds(education);
  call.requirements=[education,'Permiso de conducir vehículos de la clase B.'];
  call.deadline='2023-08-29';call.status='Cerrada';
  call.description='Concurso-oposición de 2023 para constituir una lista de contratación laboral temporal de servicios múltiples, nivel C. Las bases fijaron el cierre de solicitudes el 29 de agosto de 2023 a las 14:00. El título del aviso menciona una plaza, pero las bases constituyen una lista para necesidades temporales; no se atribuye una plaza fija. La vigencia actual de la lista no está verificada.';
  call.topics=topics.map(topic=>`Tema ${topic.number}. ${topic.text}`);
  call.syllabusUrl=BASES;call.sourceHash=hash(html+sha256);
  call.documents=[
    {title:'Ayuntamiento de Lumbier · aviso de la convocatoria',url:NOTICE,kind:'bases',checkedAt:now,sha256:hash(html)},
    {title:'Ayuntamiento de Lumbier · bases y anexo II (15 temas)',url:BASES,kind:'bases',checkedAt:now,sha256},
  ];
  return callSchema.parse(call);
}

export async function scrapeLumbierServices2023(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(NOTICE),bases=await pdfText(client,BASES);
  return [parseLumbierServices2023(html,bases.text,bases.sha256,now)];
}
