import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='abarzuza-pools-2026';
export const NOTICES=[
  {key:'peones',page:'https://www.abarzuza.es/eu/contratacion-2-peones-2/',pdf:'https://www.abarzuza.es/wp-content/uploads/sites/90/2026/05/BANDO-peones.pdf',sha256:'3ef0b40a651f57d80a15096a1eb0cfc3b4b3f069f1f107be2f09e080b8038706',heading:'2 peoi kontratatzea',evidence:['AYUNTAMIENTO DE ABÁRZUZA','El Ayuntamiento de Abárzuza convoca','2 peones','junio a 12 de septiembre de 2026','MARTES 26 de mayo de 2026']},
  {key:'socorristas',page:'https://www.abarzuza.es/eu/contratacion-socorristas-temporada-2026/',pdf:'https://www.abarzuza.es/wp-content/uploads/sites/90/2026/05/BANDO-socorristas-26-1.pdf',sha256:'89db3ae4209f8f8cf6ef237d783bccde9cbef846526dc8643b37def98953bce2',heading:'Igrileku sorosleen kontratazio 2026ko denboraldia',evidence:['AYUNTAMIENTO','DE','ABARZUZA','El Ayuntamiento de Abárzuza','2 socorristas','13 de junio a 12 de septiembre de 2026','15 de mayo de 2026']},
] as const;

export function parseAbarzuzaNotice(key:typeof NOTICES[number]['key'],html:string,pdf:string,sha256:string,now:string):Call{
  const notice=NOTICES.find(row=>row.key===key)!;
  const $=load(html),article=$('article').first(),heading=clean(article.find('h2').first().text());
  const links=article.find('a[href]').map((_,node)=>new URL($(node).attr('href')!.replace(/^http:\/\//,'https://'),notice.page).href).get();
  const body=clean(pdf);
  if(heading!==notice.heading||!links.includes(notice.pdf)||sha256!==notice.sha256||notice.evidence.some(value=>!body.includes(value)))
    throw new Error(`Abárzuzako ${key} 2026ko udal-bandoa berrikusi behar da`);
  const call=baseCall(SOURCE,notice.page,now,'Navarra');
  call.id=stableId(SOURCE,key+'-2026');
  call.title=key==='peones'?'Dos peones · piscinas municipales 2026':'Dos socorristas · piscinas municipales 2026';
  call.organization='Ayuntamiento de Abárzuza';call.location='Abárzuza';call.province='Navarra';
  call.category='Servicios';call.group='Sin clasificar';call.places=2;
  call.educationText='El bando no especifica una titulación académica.';call.acceptedQualifications=[];
  call.language=null;call.languageStatus='unknown';call.topics=[];call.syllabusUrl=null;
  call.deadline=key==='peones'?'2026-05-26':'2026-05-15';call.status='Cerrada';
  call.requirements=key==='peones'
    ?['Inscripción en Nafar Lansare como mantenedor/a de edificios y espacios públicos antes del 17/05/2026.']
    :['Inscripción en el Servicio Navarro de Empleo de Estella como socorrista hasta el 06/05/2026.'];
  call.description=key==='peones'
    ?'Bando municipal del 11/05/2026 para contratar a dos peones, principalmente en las piscinas municipales del 13/06 al 12/09/2026. Solicitudes en el Ayuntamiento antes de las 12:00 del 26/05/2026. Convocatoria histórica cerrada; el bando no publica temario ni titulación académica. Solo se cubre este bando.'
    :'Bando municipal para contratar el servicio de dos socorristas en las piscinas del 13/06 al 12/09/2026. La versión castellana fija solicitudes en el Ayuntamiento antes de las 12:00 del 15/05/2026; la columna en euskera contiene fechas de 2025 contradictorias. El detalle de funciones se ofrece en la oficina municipal, no en el PDF. Convocatoria histórica cerrada; no se publica temario ni titulación académica. Solo se cubre este bando.';
  call.documents=[{title:`Bando municipal · ${call.title}`,url:notice.pdf,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(html+sha256);
  return callSchema.parse(call);
}

export async function scrapeAbarzuzaPools2026(client:OfficialClient,now:string):Promise<Call[]>{
  const calls:Call[]=[];
  for(const notice of NOTICES){
    const html=await client.text(notice.page),pdf=await pdfText(client,notice.pdf);
    calls.push(parseAbarzuzaNotice(notice.key,html,pdf.text,pdf.sha256,now));
  }
  return calls;
}
