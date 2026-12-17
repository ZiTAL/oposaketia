import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='arrasate-aot-pool-2026';
export const INDEX='https://www.arrasate.eus/eu/baz-tramiteak/lan-eskaintzak';
export const PAGE='https://www.arrasate.eus/eu/baz-tramiteak/lan-eskaintzak/1526';
export const BASES='https://www.arrasate.eus/eu/files/pertsonala-1/2026phpa0003-002-001.pdf';
export const NOTICE='https://www.arrasate.eus/eu/files/pertsonala-1/c2607574.pdf';
const BASES_HASH='290929acbbede7c5dc808f559b1250de7f2046eb12779fb1075a5b096f9ce91b';
const NOTICE_HASH='653fdec27cb72952240f605fa475bb7d0aa5668422d638aa5ee0b1545b3d6085';

function linked(html:string,base:string,target:string) {
  const $=load(html);
  return $('a[href]').toArray().some(node=>new URL($(node).attr('href')!,base).href===target);
}

export function parseArrasateAotPool2026(index:string,page:string,basesText:string,basesHash:string,noticeText:string,noticeHash:string,now:string):Call {
  const detail=clean(load(page).text()),bases=clean(basesText),notice=clean(noticeText);
  if(!linked(index,INDEX,PAGE)||!linked(page,PAGE,BASES)||!linked(page,PAGE,NOTICE)
    ||!detail.includes('2026PHPA0003')||!detail.includes('2026/12/10')
    ||basesHash!==BASES_HASH||noticeHash!==NOTICE_HASH
    ||!bases.includes('2026PHPA0003')
    ||!bases.includes('constitución de una bolsa de trabajo de Técnico/a')
    ||!bases.includes('Grupo de clasificación: A1')
    ||!bases.includes('Perfil lingüístico: 4, perceptivo')
    ||!bases.includes('universitario en Derecho, Ciencias Políticas,')
    ||!bases.includes('Empresas, grado en Intendente Mercantil y')
    ||!notice.includes('2026PHPA0003')||!notice.includes('AYUNTAMIENTO DE MONDRAGÓN')
    ||!notice.includes('10 días hábiles'))
    throw new Error('Arrasate: berrikusi 2026PHPA0003 espedientea eta agiriak');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'2026PHPA0003');
  call.title='Técnico/a de Administración General · bolsa para Deportes 2026';
  call.organization='Ayuntamiento de Arrasate/Mondragón';call.location='Arrasate/Mondragón';call.province='Gipuzkoa';
  call.category='Administración';call.group='A1';call.places=null;
  call.educationText='Grado universitario en Derecho, Ciencias Políticas, Economía, Administración y Dirección de Empresas, Intendente Mercantil o Actuario, o equivalente legal.';
  call.acceptedQualifications=['derecho','ciencias-politicas','economia','ade'];
  call.language={name:'euskera',level:'C2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 4 de euskera, preceptivo.'];
  call.deadline='2026-12-10';call.status='Cerrada';
  call.description='Bolsa temporal de Técnico/a de Administración General para sustituir a la persona responsable de Deportes y atender otras necesidades temporales. Expediente 2026PHPA0003; las bases establecen turno libre y grupo A1. La ficha municipal publicó solicitudes del 26/11 al 10/12/2026. No se acredita una plaza fija ni la vigencia actual de la bolsa. Las bases incluyen un temario en el anexo I, que no se extrae de este PDF bilingüe a dos columnas.';
  call.syllabusUrl=BASES;
  call.documents=[
    {title:'Arrasateko Udala · bases de la bolsa AOT 2026',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'GAO 225/2026 · anuncio de la bolsa AOT',url:NOTICE,kind:'guia',checkedAt:now,sha256:noticeHash},
  ];
  call.sourceHash=hash(basesHash+noticeHash);
  return callSchema.parse(call);
}

export async function scrapeArrasateAotPool2026(client:OfficialClient,now:string):Promise<Call[]> {
  const index=await client.text(INDEX);
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  const notice=await pdfText(client,NOTICE);
  return [parseArrasateAotPool2026(index,page,bases.text,bases.sha256,notice.text,notice.sha256,now)];
}
