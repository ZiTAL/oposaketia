import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const PAMPLONA_EMAD_BON='https://bon.navarra.es/es/anuncio/-/texto/2026/236/19';
export const PAMPLONA_EMAD_PAGE='https://www.pamplona.es/node/80756';

export function parsePamplonaEmad2026(bonHtml:string,municipalHtml:string,now:string):Call{
  const $=load(bonHtml);
  const paragraphs=$('p').toArray().map(node=>clean($(node).text())).filter(Boolean);
  const heading=clean($('h2').first().text());
  const issuer=clean($('p.a-denominacion').first().text());
  const topics=paragraphs.filter(value=>/^Tema \d{1,2}[.\-–]/.test(value));
  const numbers=topics.map(value=>Number(value.match(/^Tema (\d+)/)?.[1]));
  const municipal=clean(load(municipalHtml).text());
  if(issuer!=='PAMPLONA'
    ||!heading.includes('236 - 26 de noviembre de 2026')
    ||!paragraphs.some(value=>value.includes('provisión, mediante concurso-oposición, de una plaza de responsable del EMAD, de régimen funcionarial y nivel A, al servicio del Ayuntamiento de Pamplona'))
    ||!paragraphs.some(value=>value.includes('título grado universitario, ingeniería, arquitectura o título declarado equivalente'))
    ||!paragraphs.some(value=>value.includes('veinte días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra'))
    ||!paragraphs.includes('ANEXO I.–TEMARIO')
    ||numbers.join(',')!==Array.from({length:53},(_,index)=>index+1).join(',')
    ||!municipal.includes('responsable equipo municipal atención domicilio (EMAD)')
    ||!municipal.includes('27/11/2026 - 16/12/2026')
    ||!municipal.includes('16/12/2026 - 12:00'))
    throw new Error('Iruñeko EMAD deialdiaren oinarriak edo udal-epea aldatu dira');

  const call=baseCall('pamplona-emad-2026',PAMPLONA_EMAD_BON,now,'Navarra');
  call.id=stableId('pamplona-emad-2026','2026-236-19');
  call.title='Responsable del Equipo Municipal de Atención a Domicilio (EMAD)';
  call.organization='Ayuntamiento de Pamplona / Iruñeko Udala';
  call.location='Pamplona / Iruña';call.province='Navarra';
  call.category='Servicios';call.group='A';call.places=1;
  call.educationText='Título de grado universitario, ingeniería, arquitectura o título declarado equivalente.';
  call.acceptedQualifications=['grado'];
  call.requirements=[call.educationText];
  call.deadline='2026-12-16';
  call.status=now.slice(0,10)>'2026-12-16'?'Cerrada':now.slice(0,10)<'2026-11-27'?'Próximamente':'Abierta';
  call.description='Concurso-oposición de una plaza funcionarial de nivel A. La página municipal publica la inscripción del 27 de noviembre al 16 de diciembre de 2026 a las 12:00. Consulte las bases para los demás requisitos y el baremo. Este conector cubre únicamente este proceso.';
  call.topics=topics;call.syllabusUrl=PAMPLONA_EMAD_BON;
  call.sourceHash=hash(bonHtml+'\n'+municipalHtml);
  call.documents=[{title:'BON 2026/236/19 · convocatoria, bases y 53 temas',url:PAMPLONA_EMAD_BON,kind:'bases',checkedAt:now,sha256:hash(bonHtml)}];
  return callSchema.parse(call);
}

export async function scrapePamplonaEmad2026(client:OfficialClient,now:string):Promise<Call[]>{
  const bon=await client.text(PAMPLONA_EMAD_BON);
  const municipal=await client.text(PAMPLONA_EMAD_PAGE);
  return [parsePamplonaEmad2026(bon,municipal,now)];
}
