import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {clean,parseDate,stableId} from './shared';

export const AULESTI_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m:documentLanguage.EQ.es,rrhhSponsor.EQ.Ayuntamiento%20de%20Aulesti,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export type AulestiListing=IvapListing & {startDate:string|null};

export function parseAulestiSearch(html:string):AulestiListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para Aulesti');
  }
  const aulesti=listings.filter(listing=>normalize(listing.summary).includes('ayuntamiento de aulesti'));
  if(!aulesti.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de Aulesti');
  return aulesti.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseAulestiDetail(html:string,listing:AulestiListing,now:string):Call{
  const call=parseIvapDetail(html,listing,now);
  if(!normalize(call.organization).includes('ayuntamiento de aulesti'))
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Aulesti');
  call.sourceId='aulesti';
  call.id=stableId('aulesti',listing.url);
  call.organization='Ayuntamiento de Aulesti';
  call.location='Aulesti';
  call.province='Bizkaia';
  call.deadline=listing.deadline??call.deadline;
  const today=now.slice(0,10);
  if(call.deadline){
    call.status=listing.startDate&&listing.startDate>today?'Próximamente':call.deadline<today?'Cerrada':'Abierta';
  }else{
    call.status='Pendiente de confirmar';
  }
  call.description='Proceso de Aulesti publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; consulta las bases para requisitos, turnos y programa. No cubre convocatorias municipales publicadas sólo en otros tablones.';
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeAulesti(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const html=await client.text(AULESTI_IVAP_SEARCH);
  const listings=parseAulestiSearch(html);
  if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
    warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
  if(!listings.length)return [];
  const calls:Call[]=[];
  for(const listing of listings){
    try{calls.push(parseAulestiDetail(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de Aulesti no accesible'}`);}
  }
  if(!calls.length)throw new Error('No se ha podido leer ninguna convocatoria de Aulesti');
  return calls;
}
