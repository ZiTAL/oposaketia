import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,linkList,pdfText,stableId} from './shared';

const SOURCE='altzaga-culture-2026';
export const PROCESS='https://udal.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6986/0/47/ver';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2026/03/02/c2600990.pdf';
export const CORRECTION='https://ssl7.gipuzkoa.net/convocatorias/seleccion/apuntes/CE006986-20260429121022.pdf';

export function parseAltzagaCulture2026(html:string,now:string):Call{
  const $=load(html),body=clean($.root().text());
  const links=linkList($,'a[href]',PROCESS).map(link=>link.url);
  if(!body.includes('GAZTERIA-KULTURA TEKNIKARIA OP01/2026')||
     !body.includes('Itsasondo eta Altzagako udaletako Gazteria eta Kultura teknikari lanpostua')||
     !body.includes('08/05/2026')||!body.includes('04/06/2026')||
     !links.includes(BASES)||!links.includes(CORRECTION))
    throw new Error('Altzaga culture process identity or official documents changed');
  const call=baseCall(SOURCE,PROCESS,now,'Euskadi');
  call.id=stableId(SOURCE,'OP01/2026');
  call.title='Técnico/a de Juventud y Cultura';
  call.organization='Ayuntamientos de Itsasondo y Altzaga';
  call.location='Altzaga';call.province='Gipuzkoa';call.category='Servicios';call.group='A2';call.places=1;
  call.status='Cerrada';call.deadline='2026-06-04';
  call.description='Proceso conjunto de concurso-oposición libre gestionado por Itsasondo. Las bases incluyen una plaza con dedicación del 10 % en Altzaga y del 90 % en Itsasondo. La sede oficial fija la inscripción del 8 de mayo al 4 de junio de 2026; el plazo terminó. Consulta las bases y su corrección para los requisitos y el temario.';
  call.documents=[
    {title:'Bases oficiales (BOG 40/2026)',url:BASES,kind:'bases',checkedAt:null,sha256:null},
    {title:'Corrección de bases y temario (BOG 77/2026)',url:CORRECTION,kind:'bases',checkedAt:null,sha256:null},
  ];
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeAltzagaCulture2026(client:OfficialClient,now:string):Promise<Call[]>{
  const call=parseAltzagaCulture2026(await client.text(PROCESS),now);
  for(const [index,url] of [BASES,CORRECTION].entries()){
    const pdf=await pdfText(client,url);
    const content=clean(pdf.text);
    if(!content.includes('Itsasondo')||!content.includes('Altzaga')||
       !content.includes('Técnico/a de Juventud y Cultura')||
       (index===0&&!content.includes('dedicación del 10 %'))||
       (index===1&&!content.includes('Corrección de errores')))
      throw new Error('Altzaga culture official bases identity changed');
    call.documents[index].checkedAt=now;call.documents[index].sha256=pdf.sha256;
  }
  return [callSchema.parse(call)];
}
