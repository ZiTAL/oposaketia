import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='gorliz-gardeners-2025';
export const PAGE='https://www.gorliz.eus/es-ES/Ciudadania/Trabajo-Empleo/EmpleoPublico/Paginas/bolsa-de-trabajo-para-jardineras.aspx';
export const BASES='https://www.gorliz.eus/es-ES/Ciudadania/Trabajo-Empleo/EmpleoPublico/2025jardineras/01-bases.pdf';
export const RESOLUTION='https://www.gorliz.eus/es-ES/Ciudadania/Trabajo-Empleo/EmpleoPublico/2025jardineras/05-decreto-bolsa-jardineras.pdf';
const BASES_HASH='d4e2676343587f824ca04ea66d5d80c76cb3ba4e582754dff5f04ba59094567e';
const RESOLUTION_HASH='ccface2ff633112e9d6b88c55479da9d277c3fefea0952306eaf74c884cbb55d';

export function parseGorlizGardeners2025(html:string,basesText:string,basesHash:string,resolutionText:string,resolutionHash:string,now:string):Call {
  const $=load(html);
  const links=$('a[href]').toArray().map(element=>new URL($(element).attr('href')!,PAGE).href);
  const bases=clean(basesText),resolution=clean(resolutionText);
  if(!links.includes(BASES)||!links.includes(RESOLUTION)
    ||basesHash!==BASES_HASH||resolutionHash!==RESOLUTION_HASH
    ||!bases.includes('BOB-2025a115-(II-3588)')
    ||!bases.includes('bolsa de empleo temporal de jardineras del Ayuntamiento de Gorliz')
    ||!bases.includes('concurso de méritos')
    ||!bases.includes('finalizará el 8 de julio de 2025')
    ||!bases.includes('reservada exclusivamente a mujeres')
    ||!resolution.includes('la Bolsa de Trabajo Temporal de')
    ||!resolution.includes('Jardineras, quedando constituida'))
    throw new Error('Gorlizko 2025eko lorezainen lan-poltsa berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'gardeners-pool-2025');
  call.title='Bolsa temporal de jardineras';
  call.organization='Ayuntamiento de Gorliz';call.location='Gorliz';call.province='Bizkaia';
  call.category='Servicios';call.group='Sin clasificar';call.places=null;
  call.educationText='Las bases no exigen una titulación académica concreta; la formación relacionada se valora como mérito.';
  call.acceptedQualifications=[];call.language=null;call.languageStatus='unknown';
  call.requirements=['Convocatoria reservada exclusivamente a mujeres, según las bases publicadas.'];
  call.deadline='2025-07-08';call.status='Cerrada';
  call.description='Bolsa temporal municipal para necesidades de jardinería, por concurso de méritos y sin fase de oposición. El BOB 115/2025 fijó el cierre de solicitudes el 8 de julio de 2025. El decreto municipal posterior confirma que la bolsa quedó constituida en noviembre de 2025; su vigencia actual no está comprobada. No se publica un temario de examen. Esta fuente cubre sólo este proceso histórico, no las demás convocatorias de Gorliz.';
  call.documents=[{title:'BOB 115/2025 · bases de la bolsa (II-3588)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},{title:'Decreto municipal · constitución definitiva de la bolsa',url:RESOLUTION,kind:'guia',checkedAt:now,sha256:resolutionHash}];
  call.sourceHash=hash(basesHash+resolutionHash);
  return callSchema.parse(call);
}

export async function scrapeGorlizGardeners2025(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  const resolution=await pdfText(client,RESOLUTION);
  return [parseGorlizGardeners2025(html,bases.text,bases.sha256,resolution.text,resolution.sha256,now)];
}
