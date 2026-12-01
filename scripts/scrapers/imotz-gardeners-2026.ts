import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

export const IMOTZ_PAGE='https://www.imotz.eus/bando-8/';
export const IMOTZ_BANDO='https://www.imotz.eus/wp-content/uploads/2026/04/Bando-contratacion-personas-desempleadas-2026-SEFYCU-306354.pdf';

export function parseImotzGardeners2026(page:string,pdf:string,pdfHash:string,now:string):Call{
  const $=load(page);
  const links=new Set($('a[href]').toArray().map(node=>new URL($(node).attr('href')!,IMOTZ_PAGE).href));
  const notice=clean(pdf);
  for(const fragment of [
    'NIF: P3112500H', '14/04/2026', 'CONTRATACIÓN DE 3 PERSONAS DESEMPLEADAS',
    'Puesto: Peón de jardinería.', 'Jornada laboral: Completa, 3 meses.',
    'inscrita/o en el Servicio Navarro de Empleo como peón de jardinería',
    'El día 4 de mayo se solicitará lista de personas desempleadas',
    'hasta las 13:00 horas del 22 de mayo', 'Bando contratación personas desempleadas 2026 - SEFYCU 306354',
  ])if(!notice.includes(fragment))throw new Error(`Imotzko 2026ko bandoa aldatu da (${fragment})`);
  if(clean($('h1').first().text())!=='CONTRATACIÓN DE 3 PERSONAS DESEMPLEADAS'
    ||!links.has(IMOTZ_BANDO)||!clean($('body').text()).includes('Resultados definitivos'))
    throw new Error('Imotzko udal-fitxa edo bando-esteka aldatu da');

  const call=baseCall('imotz-gardeners-2026',IMOTZ_PAGE,now,'Navarra');
  call.id=stableId('imotz-gardeners-2026','sefycu-306354');
  call.title='Peón de jardinería';call.organization='Ayuntamiento de Imotz';
  call.location='Imotz';call.province='Navarra';call.category='Servicios';call.places=3;
  call.educationText='Bandoak ez du gutxieneko titulaziorik zehazten.';
  call.acceptedQualifications=[];call.language=null;call.languageStatus='unknown';
  call.requirements=['Langabezian egotea eta Nafarroako Enplegu Zerbitzuan lorezaintzako peoi gisa izena emanda egotea.'];
  call.deadline='2026-05-22';call.status='Cerrada';
  call.description='2026ko udal-bandoak lanaldi osoko hiru hilabeteko hiru lorezaintza-peoi kontratatzea iragartzen du. Enplegu-zerbitzuko izen-ematea apirilaren 16tik 30era zen; zerrendako pertsonek maiatzaren 22ko 13:00ak arte aurkez zitzaketen agiriak. Euskara eta udaleko bizilekua merezimenduak dira, ez sarbide-baldintzak. Udal-fitxak behin betiko emaitzak argitaratu ditu. Ez da gai-zerrendarik edo titulazio-baldintzarik argitaratu bandoan.';
  call.topics=[];call.syllabusUrl=null;call.sourceHash=hash(page+pdfHash);
  call.documents=[{title:'Imotzko Udala · SEFYCU 306354 bandoa',url:IMOTZ_BANDO,kind:'bases',checkedAt:now,sha256:pdfHash}];
  return callSchema.parse(call);
}

export async function scrapeImotzGardeners2026(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(IMOTZ_PAGE);
  const pdf=await pdfText(client,IMOTZ_BANDO);
  return [parseImotzGardeners2026(page,pdf.text,pdf.sha256,now)];
}
