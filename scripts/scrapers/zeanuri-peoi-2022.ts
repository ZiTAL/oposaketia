import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='zeanuri-peoi-2022';
export const PAGE='https://www.ivap.euskadi.eus/enplegu_publiko/peoi/zeanuri/webivap00-a3lanesk/eu/';
export const BASES='https://www.ivap.euskadi.eus/contenidos/empleo_publico/zeanuri_peoi/eu_def/adjuntos/Zeanuri_Peoi.pdf';
const BASES_HASH='f9201bd7bd7e739cc645b518a1737e3f74fdf1e65e38a0e2d85e77adee256454';

export function parseZeanuriPeoi2022(html:string,text:string,sha256:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(text);
  if(!linked||!page.includes('Zeanuriko Udala')||!page.includes('2023/12/04')||!page.includes('2024/01/04')
    ||sha256!==BASES_HASH||!bases.includes('BOB-2022k248-(II-6266)')
    ||!bases.includes('Ayuntamiento de Zeanuri')||!bases.includes('Nº de plazas:1')
    ||!bases.includes('exige la titulación de certificado de')||!bases.includes('escolaridad')
    ||!bases.includes('Carnet de conducir: Tipo B')
    ||!bases.includes('ANEXO I. TEMARIO'))
    throw new Error('Zeanuriko 2022ko peoi-deialdia berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'peoi-2022');
  call.title='Peón/a · estabilización 2022';
  call.organization='Ayuntamiento de Zeanuri';call.location='Zeanuri';call.province='Bizkaia';
  call.category='Servicios';call.group='AP';call.places=1;
  call.educationText='Certificado de escolaridad.';call.acceptedQualifications=[];
  call.language={name:'euskera',level:'B1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 1 de euskera preceptivo.','Permiso de conducir B.'];
  call.deadline='2024-01-04';call.status='Cerrada';
  call.syllabusUrl=BASES;
  call.description='Una plaza laboral fija de peón/a, grupo AP, por turno libre y concurso-oposición de estabilización. El BOB 248/2022 publica las bases específicas y el temario en el anexo I. La ficha oficial de IVAP indica solicitudes del 04/12/2023 al 04/01/2024. Proceso histórico cerrado; no acredita vacantes actuales ni cubre otras convocatorias de Zeanuri.';
  call.documents=[{title:'BOB 248/2022 · bases específicas y temario (II-6266)',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(sha256);
  return callSchema.parse(call);
}

export async function scrapeZeanuriPeoi2022(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseZeanuriPeoi2022(html,bases.text,bases.sha256,now)];
}
