import {load} from 'cheerio';
import {callSchema,normalize,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseIvapList,parseIvapDetail,type IvapListing} from './ivap';
import {clean,parseDate,stableId} from './shared';

export const ORDUNA_IVAP_SEARCH='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m:documentLanguage.EQ.es,rrhhSponsor.EQ.Ayuntamiento%20de%20Ordu%C3%B1a,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;';
export type OrdunaListing=IvapListing & {startDate:string|null};

export function parseOrdunaSearch(html:string):OrdunaListing[]{
  const listings=parseIvapList(html);
  if(!listings.length){
    const text=clean(load(html)('body').text());
    if(/Su b[uú]squeda no ha obtenido ning[uú]n resultado/i.test(text))return [];
    throw new Error('El buscador oficial del IVAP no reconoce resultados para Orduña');
  }
  const orduna=listings.filter(listing=>normalize(listing.summary).includes('ayuntamiento de orduna'));
  if(!orduna.length)throw new Error('El buscador oficial del IVAP no identifica al Ayuntamiento de Orduña');
  return orduna.map(listing=>{
    const range=listing.summary.match(/Plazo(?: de inscripci[oó]n)?\s+(?:abierto|cerrado|sin comenzar)\s*\(\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*\)/i);
    const startDate=range?parseDate(range[1]):null;
    const deadline=(range&&parseDate(range[2]))??listing.deadline;
    return {...listing,deadline,startDate};
  });
}

export function parseOrdunaDetail(html:string,listing:OrdunaListing,now:string):Call{
  const call=parseIvapDetail(html,listing,now);
  const $=load(html);
  const text=normalize(clean($('body').text()));
  if(!text.includes('ayuntamiento de orduna')&&!normalize(call.organization).includes('ayuntamiento de orduna'))
    throw new Error('La ficha del IVAP no corresponde al Ayuntamiento de Orduña');
  call.sourceId='orduna';
  call.id=stableId('orduna',listing.url);
  call.organization='Ayuntamiento de Orduña';
  call.location='Orduña';
  call.province='Bizkaia';
  call.deadline=listing.deadline??call.deadline;
  const today=now.slice(0,10);
  if(call.deadline){
    call.status=listing.startDate&&listing.startDate>today?'Próximamente':call.deadline<today?'Cerrada':'Abierta';
  }else{
    call.status='Pendiente de confirmar';
  }
  call.description='Proceso de Orduña publicado en el buscador oficial de empleo público del IVAP. La ficha enlaza la documentación oficial; consulta las bases para requisitos, turnos y programa. No cubre convocatorias publicadas sólo en el tablón municipal, el BOB o el BOE.';
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeOrduna(client:OfficialClient,now:string,warn:(message:string)=>void):Promise<Call[]>{
  const html=await client.text(ORDUNA_IVAP_SEARCH);
  const listings=parseOrdunaSearch(html);
  if(load(html)('a[href*="r01kTgtPg"],a[href*="r01kPgCmd"]').length)
    warn('El buscador del IVAP publica más páginas; robots.txt excluye la paginación y sólo se lee la primera.');
  if(!listings.length)return [];
  const calls:Call[]=[];
  for(const listing of listings){
    try{calls.push(parseOrdunaDetail(await client.text(listing.url),listing,now));}
    catch(error){warn(`${listing.url}: ${error instanceof Error?error.message:'Ficha de Orduña no accesible'}`);}
  }
  if(!calls.length)throw new Error('No se ha podido leer ninguna convocatoria de Orduña');
  return calls;
}
