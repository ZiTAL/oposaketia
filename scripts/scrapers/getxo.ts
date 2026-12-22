import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,clean,parseDate,stableId} from './shared';

export const GETXO_BASE='https://eudala.getxo.eus/ope/';
export type GetxoOrganism='AG'|'ME'|'GK'|'RM'|'AC';
export type GetxoPortal={code:GetxoOrganism;organization:string;url:string};
export const GETXO_PORTALS: readonly GetxoPortal[]=[
  {code:'AG',organization:'Ayuntamiento de Getxo',url:`${GETXO_BASE}plazas.aspx?ChangeIdioma=CA&O=AG`},
  {code:'ME',organization:'Ayuntamiento de Getxo · Escuela de Música Andrés Isasi',url:`${GETXO_BASE}plazas.aspx?ChangeIdioma=CA&O=ME`},
  {code:'GK',organization:'Ayuntamiento de Getxo · Getxo Kirolak',url:`${GETXO_BASE}plazas.aspx?ChangeIdioma=CA&O=GK`},
  {code:'RM',organization:'Ayuntamiento de Getxo · Residencia Municipal Sagrado Corazón',url:`${GETXO_BASE}plazas.aspx?ChangeIdioma=CA&O=RM`},
  {code:'AC',organization:'Ayuntamiento de Getxo · Getxo Kultura',url:`${GETXO_BASE}plazas.aspx?ChangeIdioma=CA&O=AC`},
];
export type GetxoListing={code:string;title:string;year:string;published:string;deadline:string|null;detailUrl:string;portal:GetxoPortal};
export function getxoDetailUrl(portal:GetxoPortal,code:string){
  return `${GETXO_BASE}documentacion.aspx?ChangeIdioma=CA&IdCod=${encodeURIComponent(code)}&o=${portal.code}`;
}
export function parseGetxoList(html:string,portal:GetxoPortal):{listings:GetxoListing[];pages:number;total:number}{
  const $=load(html),listings:GetxoListing[]=[];
  const rows=$('#RadGridPlazas table.rgMasterTable tbody tr.rgRow, #RadGridPlazas table.rgMasterTable tbody tr.rgAltRow');
  rows.each((_,node)=>{
    const cells=$(node).children('td');
    if(cells.length<5)throw new Error('Getxo: fila del listado oficial incompleta');
    const code=clean(cells.eq(0).text()),title=clean(cells.eq(1).text()),year=clean(cells.eq(2).text()),published=clean(cells.eq(3).text()),rawDeadline=clean(cells.eq(4).text());
    if(!/^\d{4,6}$/.test(code)||!title)throw new Error('Getxo: fila del listado oficial no reconocida');
    const deadline=rawDeadline?parseDate(rawDeadline):null;
    if(rawDeadline&&!deadline)throw new Error(`Getxo: fecha límite no reconocida para ${code}`);
    listings.push({code,title,year,published,deadline,detailUrl:getxoDetailUrl(portal,code),portal});
  });
  const info=clean($('.rgInfoPart').text());
  const summary=info.match(/Pagina\s+(\d+)\s+de\s+(\d+)\s+\((\d+)\s+Elementos?\)/i);
  return {listings,pages:summary?Number(summary[2]):(rows.length?1:0),total:summary?Number(summary[3]):rows.length};
}
export function parseGetxoDetail(html:string,listing:GetxoListing,now:string):Call{
  const $=load(html),title=clean($('#TituloPagina').text());
  if(!title||normalize(title)!==normalize(listing.title))throw new Error('Getxo: el título de la ficha no coincide con el listado');
  const docTitles=$('#RadGridPlazas table.rgMasterTable tbody tr.rgRow, #RadGridPlazas table.rgMasterTable tbody tr.rgAltRow').map((_,node)=>{
    const cells=$(node).children('td');
    return cells.length>=3?clean(cells.eq(2).text()):'';
  }).get().filter(Boolean);
  const phase=normalize(docTitles.join(' ')),today=now.slice(0,10);
  const call=baseCall('getxo',listing.detailUrl,now,'Euskadi');
  call.id=stableId('getxo',`${listing.portal.code}/${listing.code}`);
  call.title=listing.title;call.organization=listing.portal.organization;call.location='Getxo';call.province='Bizkaia';call.category=categoryFor(listing.title);
  call.deadline=listing.deadline;
  if(listing.deadline&&listing.deadline>=today)call.status='Abierta';
  else if(/admitid|excluid|resultado|calificacion|examen|prueba|designacion|nombramiento|tribunal|alegacion|ejercicio|contratacion|aceptacion/.test(phase))call.status='En curso';
  else if(listing.deadline)call.status='Cerrada';
  else call.status='Pendiente de confirmar';
  call.description=`Proceso publicado en el listado oficial de la Oferta Pública de Empleo de Getxo (${listing.portal.organization}). La fecha límite es la impresa en el listado; la etiqueta «vigentes» no confirma inscripción abierta. La ficha municipal enlazada recoge la documentación oficial, pero la descarga de sus archivos usa postbacks ASP.NET y no se adjuntan bases ni temario en esta ficha.`;
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}
export async function scrapeGetxo(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const calls:Call[]=[];
  for(const portal of GETXO_PORTALS){
    let parsed:{listings:GetxoListing[];pages:number;total:number};
    try{parsed=parseGetxoList(await client.text(portal.url),portal);}
    catch(error){warn(`${portal.url}: ${error instanceof Error?error.message:'Listado oficial no accesible'}`);continue;}
    if(parsed.pages>1)warn(`${portal.url}: listado oficial con ${parsed.pages} páginas; la paginación ASP.NET no está accesible, sólo se lee la primera página (${parsed.listings.length} de ${parsed.total})`);
    if(!parsed.listings.length){warn(`${portal.url}: listado oficial sin procesos visibles`);continue;}
    for(const listing of parsed.listings){
      try{calls.push(parseGetxoDetail(await client.text(listing.detailUrl),listing,now));}
      catch(error){warn(`${listing.detailUrl}: ${error instanceof Error?error.message:'Ficha municipal no accesible'}`);}
    }
  }
  if(!calls.length)throw new Error('No se reconocen procesos de la OPE de Getxo');
  return [...new Map(calls.map(call=>[call.id,call])).values()];
}
