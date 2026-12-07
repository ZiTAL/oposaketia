import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='bermeo-secretary-2025';
export const BERMEO_LIST='https://www.bermeo.eus/udala/lan-eskaintzak';
export const BERMEO_BASES='https://www.bermeo.eus/fileadmin/user_upload/II-4473_cas.pdf';
export const BERMEO_RESOLUTION='https://www.bermeo.eus/fileadmin/bermeokoudala/doc_bermeo/Egonkortzea/Dekretu_idazkari.pdf';
const BASES_SHA256='352bfe91bc9f909fe973706a2e265b92183a61c9915f4a0c1dfbe4f496dae2c7';
const RESOLUTION_SHA256='ad305abbd1245757de417e0789bdf111ab0c18890129aaf0e94e14a02506d4fd';

export function parseBermeoSecretary2025(html:string,basesText:string,basesHash:string,resolutionText:string,resolutionHash:string,now:string):Call{
  const $=load(html);
  const sections=$('#seccioncontenido .csc-textpic-text').toArray().filter(node=>
    /Proceso selectivo para la provisión en interinidad y bolsa de trabajo del puesto de Secretario\/a del Ayuntamiento de Bermeo/i.test(clean($(node).find('strong').text())));
  if(sections.length!==1)throw new Error('Bermeoko Idazkari deialdia ez da aurkitu');
  const links=$(sections[0]).find('a[href]').toArray().map(node=>({url:new URL($(node).attr('href')!,BERMEO_LIST).href,title:clean($(node).text())}));
  if(links.filter(link=>link.url===BERMEO_BASES&&/Convocatoria y bases Núm\.140/i.test(link.title)).length!==1
    ||links.filter(link=>link.url===BERMEO_RESOLUTION&&/Idazkari lanpostua bitartekotasunean hornitzeko/i.test(link.title)).length!==1
    ||basesHash!==BASES_SHA256||resolutionHash!==RESOLUTION_SHA256
    ||!clean(basesText).includes('Ayuntamiento de Bermeo')
    ||!clean(basesText).includes('Núm. 140')
    ||!clean(basesText).includes('puesto de Secretario/a del Ayuntamiento de Bermeo')
    ||!clean(basesText).includes('Subgrupo A1')
    ||!clean(resolutionText).includes('Lan poltsa eratzea onartzea'))
    throw new Error('Bermeoko Idazkari oinarriak edo lan poltsaren ebazpena aldatu dira');
  const call=baseCall(SOURCE,BERMEO_LIST,now,'Euskadi');
  call.id=stableId(SOURCE,'idazkari-bitartekotasuna-2025');
  call.title='Secretario/a interino/a y bolsa de trabajo (2025)';
  call.organization='Ayuntamiento de Bermeo';call.location='Bermeo';call.province='Bizkaia';
  call.category='Administración';call.group='A1';call.places=1;
  call.status='Cerrada';call.deadline=null;
  call.description='Convocatoria municipal publicada en el BOB 140/2025 para cubrir interinamente el puesto de Secretaría y constituir una bolsa de trabajo. El decreto municipal de enero de 2026 aprueba la bolsa resultante. Proceso histórico; la página municipal no acredita una inscripción abierta. Consulta las bases para requisitos, programa y plazo original.';
  call.documents=[
    {title:'Convocatoria y bases · BOB 140/2025',url:BERMEO_BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'Decreto de constitución de la bolsa · enero de 2026',url:BERMEO_RESOLUTION,kind:'guia',checkedAt:now,sha256:resolutionHash},
  ];
  call.sourceHash=hash(html+basesHash+resolutionHash);
  return callSchema.parse(call);
}

export async function scrapeBermeoSecretary2025(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(BERMEO_LIST);
  const bases=await pdfText(client,BERMEO_BASES);
  const resolution=await pdfText(client,BERMEO_RESOLUTION);
  return [parseBermeoSecretary2025(html,bases.text,bases.sha256,resolution.text,resolution.sha256,now)];
}
