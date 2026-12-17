import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='astigarraga-social-worker-2026';
export const PAGE='https://www.astigarraga.eus/eu/-/gizarte-langilearen-lanpostua-betetzeko-irekiko-lehiaketa-oposizioa';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2026/12/03/c2607742.pdf';
export const BOE='https://www.boe.es/boe/dias/2026/12/14/pdfs/BOE-A-2026-26197.pdf';
const BASES_HASH='eef57e341e1e64c67e5d9c752ea4bca2fe51b77c4326df02c0be15a820f37917';
const BOE_HASH='08f1843ec3cf4088e08ed5681c83d6ca5a4c2b8a618adb37ee09230be1927370';

export function parseAstigarragaSocialWorker2026(html:string,basesText:string,basesHash:string,boeText:string,boeHash:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const bases=clean(basesText),boe=clean(boeText);
  const linked=(filename:string)=>$('a[href]').filter((_,node)=>{
    try {const url=new URL($(node).attr('href')!,PAGE);return url.hostname==='www.astigarraga.eus' && url.pathname.includes(filename);} catch {return false;}
  }).length===1;
  if(!page.includes('Haur eta nerabeentzako gizarte langilearen lanpostua betetzeko')
    || !page.includes('2027ko urtarrilaren 14an amaituko da')
    || !linked('GAO+2026-12-03.pdf') || !linked('BOE-A-2026-26197.pdf')
    || basesHash!==BASES_HASH || boeHash!==BOE_HASH
    || !bases.includes('AYUNTAMIENTO DE ASTIGARRAGA')
    || !bases.includes('GAO-I-2026-07742')
    || !bases.includes('N.º de plazas: 1')
    || !bases.includes('Grupo de clasificación: A, subgrupo A2')
    || !bases.includes('título de grado en trabajo social o equivalente')
    || !bases.includes('Perfil lingüístico: C1 (PL3), con carácter preceptivo')
    || !bases.includes('TEMARIO GENERAL') || !bases.includes('TEMARIO ESPECIFICO')
    || !boe.includes('BOE-A-2026-26197')
    || !boe.includes('Una plaza de Trabajador/a social para la infancia y adolescencia')
    || !boe.includes('veinte días hábiles'))
    throw new Error('Astigarraga: revisar la ficha y los boletines de Trabajo Social 2026');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'GAO-I-2026-07742');
  call.title='Trabajador/a social para infancia y adolescencia · concurso-oposición libre 2026';
  call.organization='Ayuntamiento de Astigarraga';call.location='Astigarraga';call.province='Gipuzkoa';
  call.category='Servicios';call.group='A2';call.places=1;
  call.educationText='Grado en Trabajo Social o equivalente.';
  call.acceptedQualifications=['trabajo-social'];
  call.requirements=[call.educationText,'Euskera C1 (PL3) preceptivo; puede acreditarse en las pruebas del proceso.'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.deadline='2027-01-14';
  call.status=now.slice(0,10)>'2027-01-14'?'Cerrada':'Abierta';
  call.syllabusUrl=BASES;
  call.description='Una plaza funcionarial A2 por concurso-oposición libre. El BOG 231/2026 contiene las bases y los temarios general y específico; el BOE de 14/12/2026 abre veinte días hábiles de solicitudes. La ficha municipal señala el 14/01/2027 como último día. Esta fuente cubre solo GAO-I-2026-07742, no los demás procesos municipales.';
  call.documents=[
    {title:'BOG 231/2026 · bases y temarios',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2026-26197 · convocatoria y plazo',url:BOE,kind:'guia',checkedAt:now,sha256:boeHash},
  ];
  call.sourceHash=hash(html+basesHash+boeHash);
  return callSchema.parse(call);
}

export async function scrapeAstigarragaSocialWorker2026(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  const boe=await pdfText(client,BOE);
  return [parseAstigarragaSocialWorker2026(html,bases.text,bases.sha256,boe.text,boe.sha256,now)];
}
