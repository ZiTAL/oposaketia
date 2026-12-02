import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='olazti';
export const HOME='https://sedeelectronica.olazti.es/';
export const PROCEDURES=[
  {id:'9644',title:'Empleado/a de limpieza de edificios municipales',heading:'Convocatoria para la provisión de una plaza de empleada-o de limpieza de edificios municipales',documentId:'677',documentTitle:'Anuncio convocatoria en BON',sha256:'05c9ff869816cd036cf538f02391eded23d79ea89c11ff2490d5d1eaf2341a7e'},
  {id:'10654',title:'Empleado/a de servicios múltiples-forestal',heading:'Convocatoria para la cobertura de una plaza de empleada-o de servicios múltiples-forestal',documentId:'1127',documentTitle:'Bases de la convocatoria',sha256:'889dbd930d1e4c0bd900a934b2e399f2381b899127ae30532b4225ffccd857b5'},
] as const;

function procedureUrl(id:string){return new URL(`/carpetaciudadana/tramite.aspx?idtramite=${id}`,HOME).href;}
function documentUrl(id:string){return new URL(`/carpetaciudadana/documentoinformativo.aspx?id=${id}&abrir=True&idioma=es`,HOME).href;}

export function parseOlazti(homeHtml:string,procedureHtmls:readonly string[],documents:readonly Buffer[],now:string):Call[]{
  if(procedureHtmls.length!==PROCEDURES.length||documents.length!==PROCEDURES.length)throw new Error('Olazti procedure set incomplete');
  const home=load(homeHtml);
  return PROCEDURES.map((entry,index)=>{
    const url=procedureUrl(entry.id),docUrl=documentUrl(entry.documentId),page=load(procedureHtmls[index]);
    const homeLink=home(`a[href]`).toArray().some(node=>new URL(home(node).attr('href')!,HOME).href===url);
    const documentLink=page('a[href]').toArray().some(node=>new URL(page(node).attr('href')!,url).href===docUrl&&clean(page(node).text())===entry.documentTitle);
    const text=clean(page('body').text());
    const closed=text.includes('PLAZO DE INSCRIPCIÓN FINALIZADO')||text.includes('Plazo de presentación de instancias finalizado');
    if(!homeLink||!text.includes('OLAZTI')||!text.includes(entry.heading)||!closed||!documentLink)
      throw new Error(`Olazti procedure ${entry.id} or official document link changed`);
    const pdf=documents[index];
    if(!pdf.subarray(0,5).equals(Buffer.from('%PDF-'))||hash(pdf)!==entry.sha256)
      throw new Error(`Olazti official PDF ${entry.documentId} changed; review required`);
    const call=baseCall(SOURCE,url,now,'Navarra');
    call.id=stableId(SOURCE,entry.id);call.title=entry.title;call.organization='Ayuntamiento de Olazti / Olazagutía';
    call.location='Olazti / Olazagutía';call.province='Navarra';call.category='Servicios';call.places=1;
    call.status='Cerrada';call.deadline=null;call.requirements=[];call.educationText='Consulta los requisitos de acceso en el documento oficial.';
    call.description='Convocatoria municipal histórica. La sede indica que la inscripción ha finalizado. Consulta las bases oficiales para los requisitos, las pruebas y los plazos; no se ha verificado aquí una fecha absoluta de cierre.';
    call.sourceHash=hash(procedureHtmls[index]+entry.sha256);
    call.documents=[{title:entry.documentTitle,url:docUrl,kind:'bases',checkedAt:now,sha256:entry.sha256}];
    return callSchema.parse(call);
  });
}

export async function scrapeOlazti(client:OfficialClient,now:string):Promise<Call[]>{
  const home=await client.text(HOME);
  const pages:string[]=[],pdfs:Buffer[]=[];
  for(const entry of PROCEDURES){
    pages.push(await client.text(procedureUrl(entry.id)));
    pdfs.push((await client.get(documentUrl(entry.documentId))).body);
  }
  return parseOlazti(home,pages,pdfs,now);
}
