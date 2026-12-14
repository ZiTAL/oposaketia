import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='zaldibar-admin-2024';
export const PAGE='https://www.zaldibar.eus/es-ES/Empleo/Oferta-Empleo-Publica/Paginas/concurso-oposicion-administrativo.aspx';
export const EUSKADI='https://www.euskadi.eus/empleo_publico/administrativoa-urbanismo-e-igualdad/web01-sedeopec/es/';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/zaldibar_adm_/es_def/adjuntos/Zaldibar_Adm.pdf';
export const BOE='https://www.boe.es/boe/dias/2024/02/06/pdfs/BOE-A-2024-2219.pdf';
const BOB_LINK='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2022/12/29/II-6086_cas.pdf';
const BASES_HASH='b312827b068efe9951707ed223526bc698535a3d30c4f2eb491208b28b312539';
const BOE_HASH='23eff87fcaa5026819b9326b1896b15d0c07549f0f01f2f8d2da186fb9d78017';

function linked(html:string,base:string,url:string) {
  const $=load(html);
  return $('a[href]').toArray().some(element=>new URL($(element).attr('href')!,base).href===url);
}

export function parseZaldibarAdmin2024(pageHtml:string,euskadiHtml:string,basesText:string,basesHash:string,boeText:string,boeHash:string,now:string):Call {
  const page=clean(load(pageHtml)('body').text());
  const listing=clean(load(euskadiHtml)('body').text());
  const bases=clean(basesText),boe=clean(boeText);
  if(!linked(pageHtml,PAGE,BOB_LINK)||!linked(pageHtml,PAGE,BOE)
    ||!linked(euskadiHtml,EUSKADI,BASES)
    ||!page.includes('Administrativo Urbanismo e Igualdad')
    ||!page.includes('07/02/2024')||!page.includes('05/03/2024')
    ||!page.includes('Turno libre')||!page.includes('PL3P')
    ||!listing.includes('Ayuntamiento de Zaldibar')
    ||!listing.includes('Administrativo/a Urbanismo e Igualdad')
    ||!listing.includes('Bachiller, técnico o equivalente')
    ||!listing.includes('PL3 con carácter preceptivo')
    ||basesHash!==BASES_HASH||!bases.includes('BOB-2022a247-(II-6086)')
    ||!bases.includes('Ayuntamiento de Zaldibar')
    ||boeHash!==BOE_HASH||!boe.includes('BOE-A-2024-2219')
    ||!boe.includes('Una plaza de Administrativo')
    ||!boe.includes('mediante el sistema de concurso-oposición, en turno libre'))
    throw new Error('Zaldibarko 2024ko administrari-deialdia berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'administrativo-urbanismo-igualdad-2024');
  call.title='Administrativo/a Urbanismo e Igualdad';
  call.organization='Ayuntamiento de Zaldibar';call.location='Zaldibar';call.province='Bizkaia';
  call.category='Administración';call.group='Sin clasificar';call.places=1;
  call.educationText='Bachiller, técnico o equivalente.';call.acceptedQualifications=['bachiller'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 3 de euskera preceptivo.'];
  call.deadline='2024-03-05';call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Una plaza de Administrativo por turno libre y concurso-oposición. La ficha de Euskadi indica Bachiller, técnico o equivalente y PL3 preceptivo. La página municipal indica solicitudes del 07/02/2024 al 05/03/2024 y publica posteriores resultados y adjudicación. Las bases BOB 247/2022 están escaneadas; el temario y su modificación no se han extraído ni verificado. El enlace directo al BOB presentó un bloqueo automatizado, pero la copia oficial de Euskadi y el anuncio BOE se verifican por SHA-256. Proceso histórico cerrado; no cubre otras convocatorias ni vacantes actuales.';
  call.documents=[
    {title:'BOB 247/2022 · bases generales y específicas (II-6086), copia oficial de Euskadi',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2024-2219 · convocatoria y plazo',url:BOE,kind:'calendario',checkedAt:now,sha256:boeHash},
  ];
  call.sourceHash=hash(basesHash+boeHash);
  return callSchema.parse(call);
}

export async function scrapeZaldibarAdmin2024(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(PAGE),listing=await client.text(EUSKADI);
  const bases=await pdfText(client,BASES),boe=await pdfText(client,BOE);
  return [parseZaldibarAdmin2024(page,listing,bases.text,bases.sha256,boe.text,boe.sha256,now)];
}
