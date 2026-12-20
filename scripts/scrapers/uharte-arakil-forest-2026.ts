import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='uharte-arakil-forest-2026';
export const PAGE='https://www.uhartearakil.eus/index.asp?idi=ES&p1=noticias&p2=3&p3=contratacion-de-una-persona-desempleada-para-trabajos-forestales';
export const BANDO='https://www.uhartearakil.eus/Argazkiak/files/20260409_Argitalpena_Bandoa_Bandoa(2).pdf';
export const BASES='https://www.uhartearakil.eus/Argazkiak/files/20260409_Beste_Oinarriak_Bases%20definitivas%20contrataci%C3%B3n%20pe%C3%B3n%20forestal.pdf';
export const BANDO_SHA='36b33addacfab4135defb246ede6adfc623e8d4196b158741fabc7b6d40c3e85';
export const BASES_SHA='166d11f6c1772004f353d3686d3bb5d4ba186d3dc6a3b0da297399b26c16ef5d';

export function parseUharteArakilForest2026(html:string,bandoText:string,bandoSha:string,basesText:string,basesSha:string,now:string):Call{
  const $=load(html),page=clean($('body').text());
  // The published bases href double-encodes ó even though the PDF path uses ó.
  const links=new Set($('a[href]').toArray().map(node=>new URL($(node).attr('href')!.replaceAll('Ã³','ó'),PAGE).href));
  const bando=clean(bandoText),bases=clean(basesText);
  if(!page.includes('CONTRATACIÓN DE UNA PERSONA DESEMPLEADA PARA TRABAJOS FORESTALES')
    ||!links.has(BANDO)||!links.has(BASES)
    ||bandoSha!==BANDO_SHA||basesSha!==BASES_SHA
    ||!bando.includes('UHARTE ARAKILGO UDALA/AYUNTAMIENTO DE UHARTE ARAKIL')
    ||!bando.includes('24 de abril de 2026')
    ||!bases.includes('CONVOCATORIA CONTRATACIÓN PEÓN TRABAJOS FORESTALES')
    ||!bases.includes('Del 04/05/2026 al 15/10/2026')
    ||!bases.includes('Graduado Escolar o equivalente')
    ||!bases.includes('antes de las 12 horas del día 24 de abril de 2026'))
    throw new Error('Uharte Arakil forest call or signed documents changed; review required');

  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'forest-worker-2026');
  call.title='Peón/a de trabajos forestales · contratación temporal';
  call.organization='Ayuntamiento de Uharte Arakil';call.location='Uharte Arakil';call.province='Navarra';
  call.category='Servicios';call.group='E';call.places=1;
  call.educationText='Graduado Escolar o equivalente o superior.';
  call.acceptedQualifications=['eso'];call.language=null;call.languageStatus='unknown';
  call.requirements=[call.educationText,'Permiso de conducir B y automóvil.','Documentación en la Oficina de Empleo de Alsasua antes de las 12:00 del 24/04/2026.'];
  call.deadline='2026-04-24';call.status='Cerrada';
  call.description='Contratación temporal del 04/05 al 15/10/2026. Las bases firmadas establecen prueba teórico-práctica y valoración de experiencia, euskera y estudios. El euskera se valora como mérito; no se infiere un nivel obligatorio. Proceso histórico cerrado; no acredita vacantes actuales.';
  call.topics=[];call.syllabusUrl=null;
  call.documents=[
    {title:'Bases municipales firmadas · peón forestal 2026',url:BASES,kind:'bases',checkedAt:now,sha256:basesSha},
    {title:'Bando municipal firmado · peón forestal 2026',url:BANDO,kind:'guia',checkedAt:now,sha256:bandoSha},
  ];
  call.sourceHash=hash(html+bandoSha+basesSha);
  return callSchema.parse(call);
}

export async function scrapeUharteArakilForest2026(client:OfficialClient,now:string):Promise<Call[]>{
  // The municipal response omits a charset header and serves Windows-1252 text.
  const page=await client.get(PAGE);
  if(!/html/i.test(page.type))throw new Error('Municipal call page is not HTML');
  const html=new TextDecoder('windows-1252').decode(page.body);
  const bando=await pdfText(client,BANDO);
  const bases=await pdfText(client,BASES);
  return [parseUharteArakilForest2026(html,bando.text,bando.sha256,bases.text,bases.sha256,now)];
}
