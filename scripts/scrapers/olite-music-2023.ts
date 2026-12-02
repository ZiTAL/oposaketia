import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='olite-music-2023';
export const PAGE='https://www.olite.es/noticias/convocatoria-pruebas-contratacion-temporal-escuela-musica-gaita-tambor-y-trompeta/';
export const BASES='https://www.olite.es/wp-content/uploads/2023/09/BASES_CONTRATACION.pdf';
const BASES_HASH='2410e8a04da56b7ad2033b2f1bc42ca1f1a49167af753485d8780511ae481aa7';

export function parseOliteMusic2023(html:string,basesText:string,basesHash:string,now:string):Call[]{
  const $=load(html),article=clean($('body').text()),bases=clean(basesText);
  if(!article.includes('El Ayuntamiento de Olite/Eriberri convoca')
    ||!article.includes('miércoles 20 de septiembre')
    ||!$('a[href]').toArray().some(a=>new URL($(a).attr('href')!,PAGE).href===BASES)
    ||basesHash!==BASES_HASH
    ||!bases.includes('AYUNTAMIENTO DE O L I T E - ERRIBERRI')
    ||!bases.includes('ESCUELA MUNICIPAL DE MÚSICA JESÚS GARCÍA LEOZ')
    ||!bases.includes('1.TROMPETA')||!bases.includes('2.GAITA Y TAMBOR'))
    throw new Error('Olite/Erriberriko 2023ko musika-deialdia edo oinarriak aldatu dira');

  return ([
    {id:'trompeta',title:'Profesor/a de música · trompeta',education:'Título de grado medio, especialidad de trompeta, Plan 66 o LOGSE.'},
    {id:'gaita-tambor',title:'Profesor/a de música · gaita y tambor',education:'Título de grado medio en viento madera o viento metal, Plan 66 o LOGSE.'},
  ] as const).map(entry=>{
    const call=baseCall(SOURCE,PAGE,now,'Navarra');
    call.id=stableId(SOURCE,entry.id);call.title=entry.title;
    call.organization='Ayuntamiento de Olite / Erriberri';call.location='Olite / Erriberri';call.province='Navarra';
    call.category='Educación';call.group='B';call.places=null;
    call.educationText=entry.education;call.requirements=[entry.education];
    call.deadline='2023-09-20';call.status='Cerrada';
    call.description='Relación de aspirantes para contratación temporal en la escuela municipal de música. Consulta las bases para el resto de requisitos y las pruebas. No se publica un número fijo de plazas.';
    call.sourceHash=hash(html+BASES_HASH);
    call.documents=[{title:'Bases de la convocatoria · profesorado de música 2023',url:BASES,kind:'bases',checkedAt:now,sha256:BASES_HASH}];
    return callSchema.parse(call);
  });
}

export async function scrapeOliteMusic2023(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(PAGE),bases=await pdfText(client,BASES);
  return parseOliteMusic2023(html,bases.text,bases.sha256,now);
}
