import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,linkList,pdfText,stableId} from './shared';

const SOURCE='legazpi-peons-2026';
export const INDEX='https://www.legazpi.eus/es/oferta-de-empleo-municipal';
export const PAGE='https://www.legazpi.eus/es/oferta-de-empleo-municipal/3-plazas-de-peon-o-peona-de-cometidos-multiples-concurso-oposicion-turno-libre';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2026/11/17/c2607412.pdf';
export const BOE='https://www.boe.es/boe/dias/2026/11/24/pdfs/BOE-A-2026-24642.pdf';
const BASES_HASH='c4cf117e922076cd87714076471a83cd7198b2835a7bdf0fb121fbb154a9bbec';

export function parseLegazpiPeons2026(index:string,page:string,basesText:string,basesHash:string,boeText:string,boeHash:string,now:string):Call{
  const indexLinks=linkList(load(index),'a[href]',INDEX);
  const $=load(page);
  const pageLinks=linkList($,'a[href]',PAGE);
  const bases=clean(basesText),boe=clean(boeText);
  if(!indexLinks.some(link=>link.url===PAGE)
    ||!clean($('h1').first().text()).includes('3 plazas de peón o peona de cometidos múltiples')
    ||!clean($('body').text()).includes('Último día para la presentación de las solicitudes: 23/12/2026')
    ||!pageLinks.some(link=>link.url===BASES)
    ||!pageLinks.some(link=>link.url===BOE)
    ||basesHash!==BASES_HASH
    ||!bases.includes('AYUNTAMIENTO DE LEGAZPI')
    ||!bases.includes('tres plazas de peón o peona de cometidos múltiples')
    ||!bases.includes('concurso-oposición libre')
    ||!boe.includes('Ayuntamiento de Legazpi')
    ||!boe.includes('Tres plazas de Peón/a de Cometidos Múltiples')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Legazpi: revisar la convocatoria de tres plazas de peón de 2026');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'BOE-A-2026-24642-peones');
  call.title='Tres plazas de peón/a de cometidos múltiples · 2026';
  call.organization='Ayuntamiento de Legazpi';call.location='Legazpi';call.province='Gipuzkoa';
  call.category='Servicios';call.group='Agrupaciones Profesionales';call.places=3;
  call.educationText='Las bases no exigen titulación específica.';
  call.requirements=['Consulta las bases oficiales para los demás requisitos de acceso.'];
  call.deadline='2026-12-23';call.status=now.slice(0,10)>'2026-12-23'?'Cerrada':'Abierta';
  call.description='Tres plazas funcionariales por concurso-oposición libre. El BOE de 24 de noviembre de 2026 abre veinte días hábiles de solicitudes desde el día siguiente; la página municipal publica el 23 de diciembre de 2026 como último día. El perfil lingüístico 1 no tiene fecha de preceptividad. Consulta las bases completas para requisitos y temario. Esta ficha cubre sólo esta convocatoria, no las otras ofertas municipales.';
  call.documents=[
    {title:'BOG 219/2026 · convocatoria y bases completas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2026-24642 · anuncio y plazo',url:BOE,kind:'guia',checkedAt:now,sha256:boeHash},
  ];
  call.sourceHash=hash(index+page+basesHash+boeHash);
  return callSchema.parse(call);
}

export async function scrapeLegazpiPeons2026(client:OfficialClient,now:string):Promise<Call[]>{
  const index=await client.text(INDEX);
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  const boe=await pdfText(client,BOE);
  return [parseLegazpiPeons2026(index,page,bases.text,bases.sha256,boe.text,boe.sha256,now)];
}
