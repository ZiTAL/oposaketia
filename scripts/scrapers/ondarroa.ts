import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {clean,linkList,parseDate,stableId} from './shared';

export const ONDARROA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m:documentLanguage.EQ.es,rrhhSponsor.EQ.Ayuntamiento%20de%20Ondarroa,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export type OndarroaListing=IvapListing & {startDate:string|null};

export function parseOndarroaSearch(html:string):OndarroaListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para Ondarroa');
  }
  const ondarroa=listings.filter(listing=>normalize(listing.summary).includes('ayuntamiento de ondarroa'));
  if(!ondarroa.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de Ondarroa');
  return ondarroa.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseOndarroaDetail(html:string,listing:OndarroaListing,now:string):Call{
  const call=parseIvapDetail(html,listing,now);
  const $=load(html);
  const text=normalize(clean($('body').text()));
  if(!text.includes('ayuntamiento de ondarroa')&&!normalize(call.organization).includes('ayuntamiento de ondarroa'))
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Ondarroa');
  const extraDocuments=linkList($,'a[href]',listing.url)
    .filter(doc=>/^(?:convocatoria\/bases|bases(?:\s|\(|$)|temario|programa|bibliograf)/i.test(doc.title))
    .map(doc=>({title:doc.title,url:doc.url,kind:/temario|programa/i.test(doc.title)?'temario' as const:'bases' as const,checkedAt:null,sha256:null}));
  call.documents=[...call.documents,...extraDocuments].filter((doc,index,array)=>array.findIndex(other=>other.url===doc.url)===index);
  call.sourceId='ondarroa';
  call.id=stableId('ondarroa',listing.url);
  call.organization='Ayuntamiento de Ondarroa';
  call.location='Ondarroa';
  call.province='Bizkaia';
  call.deadline=listing.deadline??call.deadline;
  const today=now.slice(0,10);
  if(call.deadline){
    call.status=listing.startDate&&listing.startDate>today?'Próximamente':call.deadline<today?'Cerrada':'Abierta';
  }else{
    call.status='Pendiente de confirmar';
  }
  call.description='Proceso de Ondarroa publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; comprueba las bases para requisitos, turnos y programa, ya que algunas fichas del IVAP muestran contenido de otro proceso. No cubre convocatorias municipales publicadas sólo en otros tablones.';
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeOndarroa(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const html=await client.text(ONDARROA_IVAP_SEARCH);
  const listings=parseOndarroaSearch(html);
  if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
    warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
  if(!listings.length)return [];
  const calls:Call[]=[];
  for(const listing of listings){
    try{calls.push(parseOndarroaDetail(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de Ondarroa no accesible'}`);}
  }
  if(!calls.length)throw new Error('No se ha podido leer ninguna convocatoria de Ondarroa');
  return calls;
}
