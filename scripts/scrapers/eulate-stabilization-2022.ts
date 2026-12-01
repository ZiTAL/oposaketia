import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='eulate-stabilization-2022';
export const EULATE_PAGE='https://www.eulate.es/portal/seccion.aspx?N=418';
export const EULATE_BASES='https://www.eulate.es/docs/RESOLUCION_CONVOCATORIA_CONCURSO_DE_MERITOS.pdf';
const BASES_HASH='f7e7451b0bf98db5f1d2f70bbb1cf0636c01035de0226890d684e2bc39c0133e';
const posts=[
  {number:2,title:'Empleado/a de servicios múltiples',category:'Servicios' as const,education:'Graduado escolar, formación profesional de primer grado o equivalente.',qualifications:['eso','fp-medio'] as Call['acceptedQualifications']},
  {number:3,title:'Auxiliar administrativo/a',category:'Administración' as const,education:'Bachiller Superior, FP2 o equivalente.',qualifications:['bachiller','fp-superior'] as Call['acceptedQualifications']},
];

export function parseEulateStabilization2022(page:string,pdf:string,sha256:string,now:string):Call[]{
  const $=load(page);
  const linked=$('a[href]').toArray().some(node=>{
    const url=new URL($(node).attr('href')!,EULATE_PAGE);
    return url.hostname==='www.eulate.es'&&url.pathname===new URL(EULATE_BASES).pathname;
  });
  const text=clean(pdf);
  if(!linked||!clean($('body').text()).includes('Procesos de Estabilización')
    ||sha256!==BASES_HASH
    ||!text.includes('Ayuntamiento de Eulate')
    ||!text.includes('concurso de méritos')
    ||!text.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente')
    ||!text.includes('2 D Funcionario 100 profesional Servicios GENERALES')
    ||!text.includes('3 administra D Funcionario 100 GENERALES FP2 o tivo equivalente')
    ||!text.includes('Graduado escolar, Ninguno Euskera')
    ||!text.includes('Bachiller Ninguno Euskera'))
    throw new Error('Eulateko 2022ko udal-deialdia edo oinarriak aldatu dira');

  return posts.map(post=>{
    const call=baseCall(SOURCE,EULATE_PAGE,now,'Navarra');
    call.id=stableId(SOURCE,`2022-plaza-${post.number}`);
    call.title=post.title;call.organization='Ayuntamiento de Eulate';call.location='Eulate';call.province='Navarra';
    call.category=post.category;call.group='D';call.places=1;
    call.educationText=post.education;call.acceptedQualifications=post.qualifications;
    call.requirements=[post.education];call.language=null;call.languageStatus='unknown';
    call.deadline=null;call.status='Cerrada';
    call.description=`Plaza funcionarial a jornada completa (número ${post.number} de plantilla) por concurso de méritos de estabilización. El euskera figura como mérito, no como requisito. Las bases fijan 15 días naturales desde el día siguiente a la publicación en el BON; el plazo histórico terminó, pero no se calcula una fecha absoluta. No hay temario de examen.`;
    call.topics=[];call.syllabusUrl=null;call.sourceHash=hash(page+sha256);
    call.documents=[{title:'Convocatoria y bases de estabilización de Eulate, 2022',url:EULATE_BASES,kind:'bases',checkedAt:now,sha256}];
    return callSchema.parse(call);
  });
}

export async function scrapeEulateStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(EULATE_PAGE),bases=await pdfText(client,EULATE_BASES);
  return parseEulateStabilization2022(page,bases.text,bases.sha256,now);
}
