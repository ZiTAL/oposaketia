import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,linkList,pdfText,stableId} from './shared';

const SOURCE='berriz-services-2026';
export const INDEX='https://www.berriz.eus/eu-ES/Udala/Lan-eskaintzak/Orriak/default.aspx';
export const PAGE='https://www.berriz.eus/eu-ES/Udala/Lan-eskaintzak/Orriak/convocatoria-para-la-provision-en-propiedad-de-una-1-plaza-de-operario-a-de-servicios-multiples.aspx';
const DOC_PATH='/eu-ES/Udala/Lan-eskaintzak/operarioserviciosmultiples/';
const DOCUMENTS=[
  {name:'01-bases-generales-eus.pdf',title:'Oinarri orokorrak'},
  {name:'02-bases-especificas-eus.pdf',title:'Oinarri espezifikoak'},
  {name:'03-convocatoria-operario-servicios-multiples.pdf',title:'Deialdia (BOE-A-2026-24658)'},
];

export function parseBerrizServices2026(index:string,page:string,now:string):Call{
  const indexLinks=linkList(load(index),'.slm-layout-main .link-item a[href]',INDEX);
  if(!indexLinks.some(link=>link.url===PAGE&&/Zerbitzu anitzetako langile lanpostu bat \(1\)/i.test(link.title)))
    throw new Error('Berriz 2026 services call is not in the current municipal employment list');
  const $=load(page);
  const title=clean($('h3.ms-WPTitle').first().text());
  if(!/Zerbitzu anitzetako langile lanpostu bat \(1\) jabetzan betetzeko deialdia/i.test(title))
    throw new Error('Berriz 2026 services call title changed');
  const links=linkList($,'td.CSPFileName a[href]',PAGE);
  const docs=DOCUMENTS.map(doc=>{
    const url=new URL(DOC_PATH+doc.name,INDEX).href;
    if(!links.some(link=>link.url===url&&link.title.includes(doc.title.split(' (')[0])))
      throw new Error(`Missing official Berriz document: ${doc.name}`);
    return {title:doc.title,url,kind:'bases' as const,checkedAt:null,sha256:null};
  });
  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'BOE-A-2026-24658');
  call.title=title;
  call.organization='Ayuntamiento de Berriz';call.location='Berriz';call.province='Bizkaia';
  call.places=1;call.category='Servicios';call.group='C2';
  call.deadline=null;call.status='Pendiente de confirmar';
  call.description='Convocatoria de turno libre para una plaza de operario/a de servicios múltiples. La resolución del BOE fija veinte días hábiles desde su publicación; este conector no calcula la fecha final. Consulta las bases para los requisitos y el programa. Esta ficha cubre sólo esta convocatoria, no todas las ofertas municipales.';
  call.documents=docs;call.sourceHash=hash(index+page);
  return callSchema.parse(call);
}

export async function scrapeBerrizServices2026(client:OfficialClient,now:string):Promise<Call[]>{
  const call=parseBerrizServices2026(await client.text(INDEX),await client.text(PAGE),now);
  for(const doc of call.documents){
    const pdf=await pdfText(client,doc.url);
    const content=clean(pdf.text);
    if(!content.includes('Berrizko Udala')&&!content.includes('Ayuntamiento de Berriz'))
      throw new Error(`Berriz document identity changed: ${doc.url}`);
    if(doc.url.includes('02-bases-especificas')&&!content.includes('Zerbitzu Anitzetako Langile plaza bat'))
      throw new Error('Berriz specific bases no longer identify the services call');
    if(doc.url.includes('03-convocatoria')&&!content.includes('BOE-A-2026-24658'))
      throw new Error('Berriz BOE call identifier changed');
    doc.checkedAt=now;doc.sha256=pdf.sha256;
  }
  return [callSchema.parse(call)];
}
