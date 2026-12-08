import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='muskiz-architect-2026';
export const MUSKIZ_LIST='https://www.muskiz.org/es-ES/Servicios/Empleo-formacion/Paginas/Ofertasdeempleo.aspx';
export const MUSKIZ_CALL='https://www.muskiz.org/es-ES/Servicios/Empleo-formacion/Paginas/proceso_arquitecto.aspx';
export const MUSKIZ_BASES='https://www.muskiz.org/es-ES/Servicios/Empleo-formacion/proceso_arquitecto/02-bases-arquitectura-cas.pdf';
export const MUSKIZ_AMENDMENT='https://www.muskiz.org/es-ES/Servicios/Empleo-formacion/proceso_arquitecto/16%2007%202026%20-%20II-3883_cas.pdf';
export const MUSKIZ_BOE='https://www.muskiz.org/es-ES/Servicios/Empleo-formacion/proceso_arquitecto/BOE-A-2026-17096.pdf';
const BASES_HASH='c76372142095742bd41bf14f98af14242c0624bcf14c478ac22cddd01810eb37';
const AMENDMENT_HASH='7f8d29dc8555cbf8df015463144b6c0f9f3bb1f6c7158543d575b4d8b37f4655';
const BOE_HASH='2d1447a334ee738448a2e14c7d0e4e7de2d151dc841182fd9986a18debc9e26f';

function hasLink(html:string,base:string,url:string):boolean{
  const $=load(html);
  return $('a[href]').toArray().some(node=>{
    try{return new URL($(node).attr('href')!,base).href===url;}catch{return false;}
  });
}

export function parseMuskizArchitect2026(listHtml:string,callHtml:string,documents:{bases:{text:string;sha256:string};amendment:{text:string;sha256:string};boe:{text:string;sha256:string}},now:string):Call{
  if(!hasLink(listHtml,MUSKIZ_LIST,MUSKIZ_CALL)
    ||!clean(load(callHtml)('title').text()).includes('Ayuntamiento de Muskiz - Arquitecto/a')
    ||![MUSKIZ_BASES,MUSKIZ_AMENDMENT,MUSKIZ_BOE].every(url=>hasLink(callHtml,MUSKIZ_CALL,url))
    ||documents.bases.sha256!==BASES_HASH
    ||documents.amendment.sha256!==AMENDMENT_HASH
    ||documents.boe.sha256!==BOE_HASH
    ||!clean(documents.bases.text).includes('una plaza de Arquitecto/a vacante en el Ayuntamiento de Muskiz')
    ||!clean(documents.amendment.text).includes('Suprimir las certificaciones de competencias digitales IT Txartelak como requisito')
    ||!clean(documents.boe.text).includes('BOE-A-2026-17096'))
    throw new Error('Muskizko Arkitekto deialdia edo dokumentu ofizialak aldatu dira');
  const call=baseCall(SOURCE,MUSKIZ_CALL,now,'Euskadi');
  call.id=stableId(SOURCE,'arquitecto-2026');
  call.title='Arquitecto/a (2026)';
  call.organization='Ayuntamiento de Muskiz';call.location='Muskiz';call.province='Bizkaia';
  call.category='Servicios';call.group='A1';call.places=1;
  call.status='Cerrada';call.deadline=null;
  call.description='Una plaza funcionarial de Arquitecto/a por concurso-oposición libre. El BOB 134/2026 publicó bases integradas que eliminan las IT Txartelak como requisito y abren un nuevo plazo; el BOE de 6 de agosto de 2026 anunció veinte días hábiles para solicitar. La inscripción histórica está cerrada. Consulta las bases y sus correcciones para requisitos y programa.';
  call.documents=[
    {title:'Bases originales · BOB 74/2026',url:MUSKIZ_BASES,kind:'bases',checkedAt:now,sha256:BASES_HASH},
    {title:'Modificación y bases integradas · BOB 134/2026',url:MUSKIZ_AMENDMENT,kind:'bases',checkedAt:now,sha256:AMENDMENT_HASH},
    {title:'Convocatoria · BOE-A-2026-17096',url:MUSKIZ_BOE,kind:'guia',checkedAt:now,sha256:BOE_HASH},
  ];
  call.sourceHash=hash(listHtml+callHtml+BASES_HASH+AMENDMENT_HASH+BOE_HASH);
  return callSchema.parse(call);
}

export async function scrapeMuskizArchitect2026(client:OfficialClient,now:string):Promise<Call[]>{
  const listHtml=await client.text(MUSKIZ_LIST);
  const callHtml=await client.text(MUSKIZ_CALL);
  const [bases,amendment,boe]=await Promise.all([
    pdfText(client,MUSKIZ_BASES),pdfText(client,MUSKIZ_AMENDMENT),pdfText(client,MUSKIZ_BOE),
  ]);
  return [parseMuskizArchitect2026(listHtml,callHtml,{bases,amendment,boe},now)];
}
