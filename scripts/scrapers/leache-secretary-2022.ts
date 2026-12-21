import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean} from './shared';

const SOURCE='leache-secretary-2022';
export const LEACHE_BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/262/8';
const post='Agrupación de Ayuntamientos de Aibar / Oibar y Leache';

export function parseLeacheSecretary2022(html:string,now:string):Call{
  const $=load(html);
  const header=clean($('h2').map((_,node)=>$(node).text()).get().find(text=>text.includes('BOLETÍN Nº'))??'');
  const title=clean($('p.a-titulo').contents().first().text());
  const paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get();
  const table=$('p[class^="tablas-"]').map((_,node)=>clean($(node).text())).get();
  const text=paragraphs.join('\n');
  const postIndex=table.indexOf(post);
  if(header!=='BOLETÍN Nº 262 - 30 de diciembre de 2022'
    ||clean($('p.a-ambito').text())!=='1. Comunidad Foral de Navarra'
    ||clean($('p.a-subseccion').text())!=='1.2.2. Oposiciones y concursos. Oferta Pública de Empleo'
    ||!title.startsWith('RESOLUCIÓN 679/2022, de 1 de diciembre')
    ||!title.includes('mediante el sistema excepcional de concurso de méritos')
    ||!text.includes('ANEXO III\nPlazas vacantes de Secretaría convocadas')
    ||postIndex<0
    ||table[postIndex+1]!=='DISPOSICIÓN A. 6.ª'
    ||table[postIndex+2]!=='100%'
    ||!text.includes('La presentación de solicitudes de participación en la presente convocatoria deberá realizarse en el plazo de quince días naturales')
    ||!text.includes('–Grado o licenciatura en Derecho.')
    ||!text.includes('–Grado o licenciatura en Ciencias Políticas y de la Administración o licenciatura en Sociología o licenciatura en Ciencias Políticas y Sociología.'))
    throw new Error('Leacheko idazkaritzaren 2022ko BON oinarriak aldatu dira');
  const call=baseCall(SOURCE,LEACHE_BASES,now,'Navarra');
  call.title='Secretaría · agrupación Aibar/Oibar y Leache/Leatxe · estabilización 2022';
  call.organization='Agrupación de Ayuntamientos de Aibar / Oibar y Leache / Leatxe';
  call.location='Aibar / Oibar y Leache / Leatxe';
  call.category='Administración';call.group='Sin clasificar';call.places=1;
  call.status='Cerrada';call.deadline=null;
  call.educationText='Grado o licenciatura en Derecho, Ciencias Políticas y de la Administración, Sociología o Ciencias Políticas y Sociología, o título equivalente.';
  call.acceptedQualifications=['derecho','ciencias-politicas','sociologia'];
  call.requirements=[call.educationText];
  call.language=null;call.languageStatus='unknown';
  call.description='La Resolución 679/2022 convocó por concurso excepcional de méritos plazas de Secretaría e Intervención de entidades locales navarras. El anexo III incluye una plaza de Secretaría a jornada completa para la agrupación Aibar/Oibar–Leache/Leatxe. El plazo de quince días naturales desde el BON de 30/12/2022 está cerrado. Este registro sólo representa esa plaza histórica; no acredita vacantes actuales ni cubre otras convocatorias municipales.';
  call.documents=[{title:'Resolución 679/2022, bases y anexo III (BON)',url:LEACHE_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  call.sourceHash=hash(JSON.stringify({header,title,paragraphs,table}));
  return callSchema.parse(call);
}

export async function scrapeLeacheSecretary2022(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseLeacheSecretary2022(await client.text(LEACHE_BASES),now)];
}
