import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='villafranca-services-2026';
const PAGE='https://www.villafranca.es/wp-json/wp/v2/call/10105';
const CALL='https://www.villafranca.es/convocatorias/convocatoria-confeccion-lista-contratacion-temporal-puesto-de-peon-servicios-multiples/';
const PDF='https://www.villafranca.es/wp-content/uploads/2026/02/BASES.pdf';
const SHA='03b6afe695bbdf903a9403f7d10161775daae5bbbf359654b9b2a610fe1e7d64';

export function parseVillafrancaServices2026(json:string,pdf:string,sha:string,now:string):Call{
  const page=JSON.parse(json) as {id:number;link:string;title:{rendered:string};content:{rendered:string}};
  const $=load(page.content.rendered);
  const text=clean($.text()),links=$('a[href]').map((_,node)=>$(node).attr('href')).get();
  const body=clean(pdf);
  if(page.id!==10105||page.link!==CALL||!page.title.rendered.includes('PEON SERVICIOS MULTIPLES')||
    !text.includes('Ayuntamiento de Villafranca')||!links.some(link=>link?.includes('/bases-3/'))||sha!==SHA||
    !body.includes('CONVOCATORIA PARA LA CONFECCIÓN DE UNA LISTA')||!body.includes('AYUNTAMIENTO DE VILLAFRANCA')||
    !body.includes('16 de febrero de 2026')||!body.includes('Certificado de escolaridad o equivalente'))
    throw new Error('Villafranca 2026: convocatoria o bases requieren nueva revisión');
  const call=baseCall(SOURCE,CALL,now,'Navarra');
  call.id=stableId(SOURCE,'services-list-2026');
  call.title='Lista de contratación temporal de peón de servicios múltiples · nivel E';
  call.organization='Ayuntamiento de Villafranca';call.location='Villafranca';call.province='Navarra';
  call.category='Servicios';call.group='E';call.places=null;
  call.educationText='Certificado de escolaridad o equivalente.';call.acceptedQualifications=[];
  call.language=null;call.languageStatus='unknown';call.topics=[];call.syllabusUrl=null;
  call.deadline='2026-02-16';call.status='Cerrada';
  call.requirements=['Presentar instancia oficial, DNI o tarjeta de residencia, certificado de escolaridad o equivalente y tarjeta de demandante o mejora de empleo.'];
  call.description='Lista municipal de contratación temporal para peón de servicios múltiples, nivel E. Las bases firmadas el 5 de febrero de 2026 fijan el cierre de solicitudes a las 14:30 del 16 de febrero de 2026. Convocatoria histórica cerrada; no se confirma la vigencia actual de la lista.';
  call.documents=[{title:'Bases municipales firmadas',url:PDF,kind:'bases',checkedAt:now,sha256:sha}];
  call.sourceHash=hash(json+sha);
  return callSchema.parse(call);
}

export async function scrapeVillafrancaServices2026(client:OfficialClient,now:string):Promise<Call[]>{
  const json=await client.text(PAGE),pdf=await pdfText(client,PDF);
  return [parseVillafrancaServices2026(json,pdf.text,pdf.sha256,now)];
}
