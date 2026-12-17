import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='mutiloa-services-2025';
export const PAGE='https://www.ivap.euskadi.eus/enplegu_publiko/zerbitzuanitzetako-peoia/webivap00-a3lanesk/eu/';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2025/02/03/c2500365.pdf';
const BASES_HASH='5d9d390e3f5af8f0278185fa293a8d6ded5226958e678a421a8fce61287d2486';

export function parseMutiloaServices2025(html:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(basesText);
  if(!linked||!page.includes('Mutiloako udala')||!page.includes('2025/02/18 - 2025/03/17')
    ||basesHash!==BASES_HASH
    ||!bases.includes('AYUNTAMIENTO DE MUTILOA')
    ||!bases.includes('GAO-I-2025-00365')
    ||!bases.includes('una plaza de Operario de Servicios Múltiples')
    ||!bases.includes('Concurso-Oposición libre')
    ||!bases.includes('Carácter: Laboral')
    ||!bases.includes('Perfil lingüístico: 1, preceptivo')
    ||!bases.includes('Certificado de escolaridad y permiso de')
    ||!bases.includes('conducir clase B1')
    ||!bases.includes('ANEXO I')||!bases.includes('TEMARIO')
    ||!bases.includes('Tema 15. Averías y reparaciones elementales'))
    throw new Error('Mutiloa: revisar la ficha IVAP y las bases GAO 21/2025');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'municipal-services-worker-2025');
  call.title='Operario/a polivalente de servicios múltiples de Mutiloa · 2025';
  call.organization='Ayuntamiento de Mutiloa';call.location='Mutiloa';call.province='Gipuzkoa';
  call.category='Servicios';call.group='AP';call.places=1;
  call.educationText='Certificado de escolaridad.';call.acceptedQualifications=[];
  call.language={name:'euskera',level:'B1'};call.languageStatus='known';
  call.requirements=['Certificado de escolaridad.','Permiso de conducir clase B1, según las bases.','Perfil lingüístico 1 preceptivo.'];
  call.deadline='2025-03-17';call.status='Cerrada';call.syllabusUrl=BASES;call.topics=[];
  call.description='Plaza laboral municipal por concurso-oposición libre. El anexo I de las bases contiene 15 temas. IVAP indica solicitudes del 18 de febrero al 17 de marzo de 2025, pero etiqueta el puesto como funcionario; las bases oficiales especifican carácter laboral. El plazo está cerrado. No acredita vigencia de la lista para necesidades temporales, vacantes actuales ni otras convocatorias de Mutiloa.';
  call.documents=[{title:'BOG 21/2025 · convocatoria, bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeMutiloaServices2025(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseMutiloaServices2025(html,bases.text,bases.sha256,now)];
}
