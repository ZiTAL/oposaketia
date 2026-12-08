import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='etxebarria-services-2025';
export const PAGE='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/copia_etxebarria_op_serv/es_def/index.shtml';
export const BASES='https://www.etxebarria.biz/es-ES/Ayuntamiento/OfertasPublicasdeEmpleo/2025_operarioaserviciosmultiples/20250311-convocatoria-puesto-operario-servicios-multiples.pdf';
const BASES_HASH='3e94d429f7eb79cedeb87ef96cfd555319f9cb22cfbc2dafc08da7746788439f';

export function parseEtxebarriaServices2025(pageHtml:string,basesText:string,basesHash:string,now:string):Call{
  const $=load(pageHtml);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(node=>{
    const href=$(node).attr('href');
    return !!href&&new URL(href,PAGE).href===BASES&&clean($(node).text())==='BASES';
  });
  const bases=clean(basesText);
  if(!linked||basesHash!==BASES_HASH
    ||!page.includes('Ayuntamiento de Etxebarria')
    ||!page.includes('Operario de servicios múltiples')
    ||!page.includes('25/04/2025')||!page.includes('23/05/2025')
    ||!bases.includes('BOB-2025a048-(II-1226)')
    ||!bases.includes('Ayuntamiento de Etxebarria')
    ||!bases.includes('puesto de operario de servicios múltiples')
    ||!bases.includes('Grupo: C2')
    ||!bases.includes('Perfil lingüístico 1')
    ||!bases.includes('permiso de conducir B1')
    ||!bases.includes('ANEXO II')
    ||!bases.includes('Tema 5: Mantenimiento y conservación de edificios y mobiliario público'))
    throw new Error('Etxebarriako 2025eko zerbitzu anitzeko lanpostuaren oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'BOB-2025a048-II-1226');
  call.title='Operario de servicios múltiples · concurso-oposición libre 2025';
  call.organization='Ayuntamiento de Etxebarria';call.location='Etxebarria';call.province='Bizkaia';
  call.category='Servicios';call.group='C2';call.places=1;
  call.educationText='Las bases exigen la titulación académica oficial requerida, sin concretarla.';
  call.acceptedQualifications=[];
  call.requirements=[call.educationText,'Perfil lingüístico 1 de euskera preceptivo.','Permiso de conducir B1.'];
  call.deadline='2025-05-23';call.status='Cerrada';call.syllabusUrl=BASES;
  call.description='Convocatoria histórica de turno libre por concurso-oposición para cubrir un puesto de servicios múltiples. IVAP indica una plaza de personal laboral fijo y el plazo 25/04/2025–23/05/2025. Las bases publicadas en el BOB 48/2025 incluyen cinco temas en el anexo II. No se concreta una titulación en las bases consultadas. Esta ficha no cubre otros procesos de Etxebarria ni acredita vacantes actuales.';
  call.documents=[{title:'BOB 48/2025, II-1226 · convocatoria, bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(hash(pageHtml)+basesHash);
  return callSchema.parse(call);
}

export async function scrapeEtxebarriaServices2025(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseEtxebarriaServices2025(page,bases.text,bases.sha256,now)];
}
