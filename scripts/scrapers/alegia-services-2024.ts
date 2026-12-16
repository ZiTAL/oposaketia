import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='alegia-services-2024';
export const PAGE='https://www.euskadi.eus/empleo_publico/operario-polivalente-de-servicios/web01-sedeopec/es/';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/alegia_ope_poli_ser/es_def/adjuntos/Oinarriak_Alegia_Zer_Anitze_langi.pdf';
const BASES_SHA256='f3d41fcc6b7550a5034997b0dd7d19576b2304dea232b02497b96de49f3b3217';

export function parseAlegiaServices2024(html:string,text:string,sha256:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(text);
  if(!linked||!page.includes('Ayuntamiento de Alegia')||!page.includes('Operario Polivalente de Servicios')
    ||!page.includes('22/10/2024 - 19/11/2024')||sha256!==BASES_SHA256
    ||!bases.includes('GAO-I-2024-07048')||!bases.includes('AYUNTAMIENTO DE ALEGIA')
    ||!bases.includes('una plaza de Operario Polivalente de Servicios')
    ||!bases.includes('Perfil lingüístico exigido: 2, preceptivo')
    ||!bases.includes('Carnet de conducir B y A1')
    ||!bases.includes('TEMARIO GENERAL')||!bases.includes('TEMARIO ESPECÍFICO'))
    throw new Error('Alegiako 2024ko zerbitzuetako deialdia berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'gao-2024-197-7048');
  call.title='Operario/a polivalente de servicios · 2024';
  call.organization='Ayuntamiento de Alegia';call.location='Alegia';call.province='Gipuzkoa';
  call.category='Servicios';call.group='AP';call.places=1;
  call.educationText='Certificado de Escolaridad, Graduado Escolar, Bachiller Elemental, ESO, FP de primer grado o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Euskera PL2 preceptivo.','Permiso de conducir B y A1, o permiso B con más de tres años de antigüedad.'];
  call.deadline='2024-11-19';call.status='Cerrada';call.syllabusUrl=BASES;
  call.description='Una plaza funcionarial de Operario/a Polivalente de Servicios por concurso-oposición en turno libre. Las bases oficiales del GAO 197/2024 exigen PL2 y permisos de conducir B y A1, con la alternativa de un permiso B de más de tres años. El anexo III contiene temario general y específico. La ficha de Euskadi indica solicitudes del 22/10/2024 al 19/11/2024. Proceso histórico cerrado; no acredita vacantes actuales ni cubre otras convocatorias de Alegia.';
  call.documents=[{title:'GAO 197/2024 · convocatoria, bases y temario (7048)',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(sha256);
  return callSchema.parse(call);
}

export async function scrapeAlegiaServices2024(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseAlegiaServices2024(html,bases.text,bases.sha256,now)];
}
