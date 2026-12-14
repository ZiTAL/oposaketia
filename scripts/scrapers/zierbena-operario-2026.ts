import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,linkList,pdfText,stableId} from './shared';

const SOURCE='zierbena-operario-2026';
export const INDEX='https://www.zierbena.net/es-ES/Ayuntamiento/Trabajo/Paginas/default.aspx';
export const PAGE='https://www.zierbena.net/es-ES/Ayuntamiento/Trabajo/Paginas/20260309-operario.aspx';
const DOC_BASE='https://www.zierbena.net/es-ES/Ayuntamiento/Trabajo/2026_operario/';
const DOCUMENTS=[
  {name:'03-modificacion-bases-provision-propiedad-plaza-operario-cas.pdf',title:'Bases completas modificadas (BOB 179/2026)',kind:'bases' as const},
];

export function parseZierbenaOperario2026(index:string,page:string,now:string):Call{
  if(!linkList(load(index),'a[href]',INDEX).some(link=>link.url===PAGE&&link.title==='Una plaza de Operario/a 2026'))
    throw new Error('Zierbena operario call is not in the municipal employment list');
  const $=load(page);
  const title=clean($('h3.ms-WPTitle').first().text());
  if(title!=='Una plaza de Operario/a 2026')throw new Error('Zierbena operario page title changed');
  const links=linkList($,'td.CSPFileName a[href]',PAGE);
  const docs=DOCUMENTS.map(doc=>{
    const url=DOC_BASE+doc.name;
    if(!links.some(link=>link.url===url))throw new Error(`Missing official Zierbena document: ${doc.name}`);
    return {title:doc.title,url,kind:doc.kind,checkedAt:null,sha256:null};
  });
  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'BOE-A-2026-21707');
  call.title=title;call.organization='Ayuntamiento de Zierbena';call.location='Zierbena';call.province='Bizkaia';
  call.category='Servicios';call.group='C2';call.places=1;
  call.deadline=null;call.status='Pendiente de confirmar';
  call.description='Convocatoria de turno libre por concurso-oposición para una plaza de operario/a. El BOE fija veinte días hábiles desde su publicación; consulta las bases completas para los requisitos y el programa. Esta ficha cubre sólo esta convocatoria.';
  call.documents=docs;call.sourceHash=hash(index+page);
  return callSchema.parse(call);
}

export async function scrapeZierbenaOperario2026(client:OfficialClient,now:string):Promise<Call[]>{
  const call=parseZierbenaOperario2026(await client.text(INDEX),await client.text(PAGE),now);
  for(const doc of call.documents){
    const pdf=await pdfText(client,doc.url);
    const content=clean(pdf.text);
    if(!content.includes('Ayuntamiento de Zierbena')||!content.includes('CONVOCATORIA Y BASES REGULADORAS')||!content.includes('OPERARIO/ A EN EL AYUNTAMIENTO DE ZIERBENA'))
      throw new Error('Zierbena complete bases identity changed');
    doc.checkedAt=now;doc.sha256=pdf.sha256;
  }
  return [callSchema.parse(call)];
}
