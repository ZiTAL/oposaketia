import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='dgt-traffic-2025';
export const INDEX='https://www.dgt.es/menusecundario/seleccion-y-formacion/oposiciones-y-concursos/index.html';
export const DETAIL='https://www.dgt.es/menusecundario/seleccion-y-formacion/oposiciones-y-concursos/oposiciones-al-Cuerpo-General-Administrativo-de-la-Administracion-del-Estado-especialidad-de-Trafico-Acceso-libre-y-promocion-interna-OEP-2025/';
export const BASES='https://www.boe.es/buscar/doc.php?id=BOE-A-2025-27061';
export const DESTINATIONS='https://www.dgt.es/export/sites/web-DGT/.galleries/downloads/menu-secundario/Oposiciones/Oposiciones-al-Cuerpo-General-Administrativo-de-la-Administracion-del-Estado-Especialidad-de-Trafico-acceso-libre-y-promocion-interna-OEP-2025/report_Resolucion-oferta-de-destinos-y-anexo-I.pdf';

const locations=[
  {office:'JPT ARABA/ÁLAVA',place:'VITORIA-GASTEIZ',province:'Araba / Álava',count:1},
  {office:'JPT BIZKAIA',place:'BILBAO',province:'Bizkaia',count:2},
  {office:'JPT GIPUZKOA',place:'DONOSTIA-SAN SEBASTIAN',province:'Gipuzkoa',count:5},
] as const;

export function parseDgtTraffic2025(indexHtml:string,detailHtml:string,basesHtml:string,destinationsText:string,destinationsHash:string,now:string):Call[]{
  const index=load(indexHtml),detail=load(detailHtml),bases=load(basesHtml);
  const links=(page:ReturnType<typeof load>,origin:string,target:string)=>page('a[href]').filter((_,node)=>{
    try{return new URL(page(node).attr('href')!,origin).href===target;}catch{return false;}
  }).length;
  const body=clean(bases('#texto').text()||bases('body').text());
  if(links(index,INDEX,DETAIL)!==1||links(detail,DETAIL,DESTINATIONS)<1
    ||!clean(detail('body').text()).includes('OEP 2025')
    ||!body.includes('BOE-A-2025-27061')
    ||!body.includes('cien plazas de acceso libre, y cuarenta y ocho por promoción interna')
    ||!body.includes('título de Bachiller o Técnico')
    ||!body.includes('El programa que ha de regir los procesos selectivos se incluye como anexo I')
    ||!destinationsText.includes('RELACIÓN DE PUESTOS DE TRABAJO OFERTADOS A LA VII PROMOCIÓN')
    ||!destinationsText.includes('ESPECIALIDAD DE TRÁFICO. ACCESO LIBRE'))
    throw new Error('DGT 2025: convocatoria, bases o destinos no identificados');

  return locations.map(({office,place,province,count})=>{
    const row=destinationsText.split('\n').filter(line=>line.includes(office));
    if(row.length!==1||!new RegExp(`${place}\\s+EXAMINADOR/EXAMINADORA\\s+18\\s+${count}\\s+`).test(row[0]))
      throw new Error(`DGT 2025: destino ${office} no confirmado`);
    const call=baseCall(SOURCE,DETAIL,now,'Euskadi');
    call.id=stableId(SOURCE,office);
    call.title='Examinador/a · Cuerpo General Administrativo, especialidad Tráfico';
    call.organization='Dirección General de Tráfico';
    call.location=place==='DONOSTIA-SAN SEBASTIAN'?'Donostia / San Sebastián':place==='VITORIA-GASTEIZ'?'Vitoria-Gasteiz':'Bilbao';
    call.province=province;call.category='Administración';call.group='C1';call.places=count;
    call.educationText='Bachiller o Técnico, según el apartado 3.8 de la convocatoria.';
    call.requirements=[call.educationText];
    call.status='Cerrada';call.deadline=null;
    call.description='Proceso estatal de acceso libre convocado en diciembre de 2025. La resolución de destinos de 20/08/2026 ofrece estos puestos de examinador/a en esta jefatura; son destinos históricos para aspirantes que superaron el proceso, no plazas con inscripción abierta. Las 48 plazas de promoción interna de la convocatoria estatal no se atribuyen a esta jefatura. El programa de acceso libre está en el anexo I del BOE.';
    call.syllabusUrl=BASES;
    call.documents=[
      {title:'BOE-A-2025-27061 · convocatoria, bases y programa',url:BASES,kind:'bases',checkedAt:now,sha256:hash(basesHtml)},
      {title:'DGT · resolución de destinos de acceso libre, anexo I',url:DESTINATIONS,kind:'guia',checkedAt:now,sha256:destinationsHash},
    ];
    call.sourceHash=hash(indexHtml+detailHtml+hash(basesHtml)+destinationsHash);
    return callSchema.parse(call);
  });
}

export async function scrapeDgtTraffic2025(client:OfficialClient,now:string):Promise<Call[]>{
  const index=await client.text(INDEX);
  const detail=await client.text(DETAIL);
  const bases=await client.text(BASES);
  const destinations=await pdfText(client,DESTINATIONS);
  return parseDgtTraffic2025(index,detail,bases,destinations.text,destinations.sha256,now);
}
