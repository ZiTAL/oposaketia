import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='mungia-modernization-2023';
export const PAGE='https://www.euskadi.eus/web01-sedeopec/es/contenidos/empleo_publico/munguia_tecnico_modernizacion/es_def/index.shtml';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/munguia_tecnico_modernizacion/es_def/Munguia__tecnico_modernizacion_cas_generales-y-especificas.pdf';
export const BASES_SHA256='f696af7a6c006f13e1b64e6d7177bff3f3ea8d75917f233ce18041d6f802ea7d';

export function parseMungiaModernization2023(pageHtml:string,basesText:string,basesHash:string,now:string):Call{
  const $=load(pageHtml);
  const page=clean($('body').text());
  const bases=clean(basesText);
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  if(!linked||!page.includes('Ayuntamiento de Munguia')
    ||!page.includes('de Modernizaci')||!page.includes('Tecnol')
    ||!page.includes('15/11/2023 - 14/12/2023')
    ||basesHash!==BASES_SHA256
    ||!bases.includes('BOB-2023a212-(II-5204)')
    ||!bases.includes('Ayuntamiento de Mungia')
    ||!bases.includes('concurso-oposición libre')
    ||!bases.includes('Grado en Ingeniería Informática o Telecomunica- ciones')
    ||!bases.includes('Perfil Lingüístico 4')
    ||!bases.includes('TEMARIO GENERAL')||!bases.includes('TEMARIO ESPECÍFICO'))
    throw new Error('Mungiako modernizazio teknikariaren 2023ko oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'modernization-technician-2023');
  call.title='Técnico/a de Modernización y Transformación Tecnológica · 2023';
  call.organization='Ayuntamiento de Mungia';call.location='Mungia';call.province='Bizkaia';
  call.category='Servicios';call.group='A1';call.places=1;
  call.educationText='Grado en Ingeniería Informática o Telecomunicaciones o equivalente.';
  call.acceptedQualifications=['ingenieria-informatica','ingenieria-telecomunicaciones'];
  call.language={name:'euskera',level:'C2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 4 preceptivo; las bases contemplan PL3 si ninguna persona aspirante acredita PL4.'];
  call.deadline='2023-12-14';call.status='Cerrada';
  call.syllabusUrl=BASES;call.topics=[];
  call.description='Una plaza funcionarial A1 de Administración Especial por concurso-oposición libre. Las bases corregidas del BOB 212/2023 dejan sin efecto las publicaciones anteriores de septiembre de 2023; contienen temario general y específico en el anexo I. La ficha de Euskadi publica solicitudes del 15/11/2023 al 14/12/2023. Proceso histórico cerrado; la bolsa prevista no acredita su vigencia actual. El conector cubre solo esta convocatoria, no otros procesos municipales ni vacantes actuales.';
  call.documents=[{title:'BOB 212/2023 · bases corregidas y temario (II-5204)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeMungiaModernization2023(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseMungiaModernization2023(page,bases.text,bases.sha256,now)];
}
