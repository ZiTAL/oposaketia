import {execFile} from 'node:child_process';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='lerga-stabilization-2022';
export const LERGA_PAGE='https://lerga.es/';
export const LERGA_BASES='https://lerga.es/imagenes/BASES_CONVOCATORIA_ESTABILIZACION.docx';
// The municipality's published DOCX was checked on 2026-12-01. Pin its bytes:
// a replacement requires another review of the posts and requirements.
export const LERGA_BASES_SHA256='0bfda84e527f3f7366ad10237b70cc037ff0bac58b9bd22ab662d88cca027b0d';

export function parseLergaStabilization(page:string,basesText:string,basesHash:string,now:string):Call[]{
  const $=load(page);
  const link=$('a.sede-item[href]').toArray().find(a=>clean($(a).text()).includes('Bases Convocatoria Estabilización'));
  if(!link||new URL($(link).attr('href')!,LERGA_PAGE).href!==LERGA_BASES
    ||!clean($('body').text()).includes('Ayuntamiento de Lerga')
    ||basesHash!==LERGA_BASES_SHA256
    ||!basesText.includes('Lerga, 9 de diciembre de 2022')
    ||!basesText.includes('ENTIDAD LOCAL CONVOCANTE\nAYUNTAMIENTO DE LERGA')
    ||!basesText.includes('a través del procedimiento de concurso de méritos')
    ||!basesText.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||!basesText.includes('Empleado servicios múltiples\nD\nL\n20 %\nAdministración General\nGraduado Escolar, Formación Profesional de primer grado o equivalente.')
    ||!basesText.includes('Técnico contable\nB\nL\n20 %\nAdministración General\nTitulación universitaria de grado medio o equivalente'))
    throw new Error('Lergako 2022ko udal-deialdia edo oinarriak aldatu dira');

  const posts=[
    {key:'services',title:'Empleado/a de servicios múltiples · estabilización 2022',group:'D',category:'Servicios' as const,education:'Graduado Escolar, Formación Profesional de primer grado o equivalente.',qualifications:['eso'] as Call['acceptedQualifications']},
    {key:'accounting',title:'Técnico/a contable · estabilización 2022',group:'B',category:'Administración' as const,education:'Titulación universitaria de grado medio o equivalente.',qualifications:[] as Call['acceptedQualifications']},
  ];
  return posts.map(post=>{
    const call=baseCall(SOURCE,LERGA_PAGE,now,'Navarra');
    call.id=stableId(SOURCE,`2022-${post.key}`);
    call.title=post.title;call.organization='Ayuntamiento de Lerga';call.location='Lerga';call.province='Navarra';
    call.category=post.category;call.group=post.group;call.places=1;
    call.educationText=post.education;call.acceptedQualifications=post.qualifications;
    call.requirements=[post.education];call.language=null;call.languageStatus='known';
    call.deadline=null;call.status='Cerrada';
    call.description='Plaza laboral fija al 20 % de jornada, por concurso de méritos de estabilización. Las bases municipales de 09/12/2022 establecen 15 días naturales para solicitudes desde el día siguiente a su publicación en el BON; no se calcula una fecha absoluta. Inglés, francés y alemán figuran como méritos, no como requisitos. El concurso no tiene examen ni temario. Proceso histórico.';
    call.sourceHash=hash(page+basesHash);
    call.documents=[{title:'Ayuntamiento de Lerga · bases de estabilización 2022 (DOCX)',url:LERGA_BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
    return callSchema.parse(call);
  });
}

export async function scrapeLergaStabilization(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(LERGA_PAGE);
  const response=await client.get(LERGA_BASES);
  if(!response.body.subarray(0,4).equals(Buffer.from([0x50,0x4b,0x03,0x04])))throw new Error('Lergako oinarriak ez dira DOCX');
  const dir=await mkdtemp(join(tmpdir(),'oposaketia-lerga-'));
  try{
    const file=join(dir,'bases.docx');await writeFile(file,response.body);
    const {stdout}=await promisify(execFile)('unzip',['-p',file,'word/document.xml'],{timeout:20000,maxBuffer:2_000_000});
    const $=load(stdout,{xmlMode:true});
    const text=$('w\\:p').map((_,p)=>$(p).find('w\\:t').map((_,t)=>$(t).text()).get().join('')).get().join('\n');
    return parseLergaStabilization(page,text,hash(response.body),now);
  }finally{await rm(dir,{recursive:true,force:true});}
}
