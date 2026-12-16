import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='berango-police-2026';
export const PAGE='https://www.euskadi.eus/contenidos/empleo_publico/ope_2026_avpe_conjunta7/es_def/index.shtml';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/ope_2026_avpe_conjunta7/es_def/Bases-gastelaniaz.pdf';
export const BASES_SHA256='6b7ef7b3492b29fdc98f0e123802a758cbaff21bf598cf06d9c58d18eb92c67a';

export function parseBerangoPolice2026(html:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(html),page=clean($('body').text()),bases=clean(basesText);
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const rows=bases.match(/\bBasauri\s+1\s+([\s\S]{0,800}?)\bBerango\s+1\s+([\s\S]{0,800}?)\bBermeo\s+\d+\b/);
  const berangoProfile=rows?.[1]??'',berangoRow=rows?.[2]??'';
  if(!linked||!page.includes('593. (430 Ertzaintza y 163 Policía Local)')
    ||!page.includes('26 de noviembre de 2026')||basesHash!==BASES_SHA256
    ||!bases.includes('2026/4557')||!bases.includes('jueves 29 de octubre de 2026')
    ||!berangoRow.includes('Clase Policía Municipal')||!berangoRow.includes('Subgrupo C1')
    ||!berangoProfile.includes('1 plaza con perfil lingüístico 2 de la administración (euskera), con fecha de preceptividad vencida')
    ||!bases.includes('– Berango. – Vitoria-Gasteiz.')
    ||!bases.includes('ANEXO 2')||!bases.includes('TEMARIO'))
    throw new Error('Berango police call or official joint bases changed');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'policia-local-conjunta-7-2026');
  call.title='Agente de Policía Local · convocatoria conjunta 7';
  call.organization='Ayuntamiento de Berango';call.location='Berango';call.province='Bizkaia';
  call.category='Servicios';call.group='C1';call.places=1;
  call.educationText='Título de Bachiller o equivalente, o cualquier otro de nivel superior.';
  call.requirements=['La plaza de Berango tiene perfil lingüístico 2 preceptivo. Las bases exigen permiso B al cierre de solicitudes y permiso A antes del nombramiento como funcionario de carrera; consulta las bases para los demás requisitos.'];
  call.deadline='2026-11-26';call.status='Cerrada';
  call.syllabusUrl=BASES;call.topics=[];
  call.description='Una plaza C1 de Policía Local de Berango en la séptima convocatoria conjunta de la Academia Vasca de Policía y Emergencias, por concurso-oposición libre. El anexo 2 contiene el temario. El plazo de inscripción terminó el 26/11/2026; el proceso puede continuar. Este registro representa sólo la plaza de Berango y se solapa con la convocatoria conjunta agregada.';
  call.documents=[{title:'BOPV 207/2026 · convocatoria conjunta, bases y temario (2026/4557)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(html+basesHash);
  return callSchema.parse(call);
}

export async function scrapeBerangoPolice2026(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE),bases=await pdfText(client,BASES);
  return [parseBerangoPolice2026(html,bases.text,bases.sha256,now)];
}
