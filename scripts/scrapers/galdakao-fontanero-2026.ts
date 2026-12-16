import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='galdakao-fontanero-2026';
export const MUNICIPAL='https://www.galdakao.eus/convocatorias-en-tramite';
export const EUSKADI='https://www.euskadi.eus/web01-sedeopec/es/contenidos/empleo_publico/galdakao_fontaneria/es_def/index.shtml';
export const BASES='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/02/16/II-687_cas.pdf';
export const BOE='https://www.boe.es/boe/dias/2026/04/29/pdfs/BOE-A-2026-9331.pdf';
const BOE_SHA256='85e5db0103ccae36e014bd04a730337a1ae4ee4181829db9749f9ece806a13c6';
const MUNICIPAL_BASES='https://www.galdakao.eus/Documentos/Convocatorias/2000088/II-687_cas.pdf';
const MUNICIPAL_BOE='https://www.galdakao.eus/Documentos/Convocatorias/2000088/BOE-A-2026-9331.pdf';

export function parseGaldakaoFontanero2026(municipalHtml:string,euskadiHtml:string,boeText:string,boeHash:string,now:string):Call {
  const municipal=load(municipalHtml),euskadi=load(euskadiHtml);
  const municipalText=clean(municipal('body').text());
  const euskadiText=clean(euskadi('body').text());
  const boe=clean(boeText);
  const municipalLinks=new Set(municipal('a[href]').toArray().map(element=>new URL(municipal(element).attr('href')!,MUNICIPAL).href));
  const euskadiLinks=new Set(euskadi('a[href]').toArray().map(element=>new URL(euskadi(element).attr('href')!,EUSKADI).href));
  if(!municipalText.includes('1 PLAZA DE OFICIAL FONTANERA/O')
    ||!municipalText.includes('Desde el 30/04/2026 hasta el 28/05/2026')
    ||!municipalLinks.has(MUNICIPAL_BASES)
    ||!municipalLinks.has(MUNICIPAL_BOE)
    ||!euskadiText.includes('Ayuntamiento de Galdakao')
    ||!euskadiText.includes('30/04/2026 - 28/05/2026')
    ||!euskadiText.includes('Graduado en Educación Secundaria Obligatoria')
    ||!euskadiText.includes('Perfil lingüístico 1 (B1-B1) de euskera de carácter no preceptivo')
    ||!euskadiLinks.has(BASES)
    ||boeHash!==BOE_SHA256
    ||!boe.includes('BOE-A-2026-9331')
    ||!boe.includes('Una plaza de Oficial de Fontanería')
    ||!boe.includes('en turno libre'))
    throw new Error('Galdakao fontanero call or official notice changed');

  const call=baseCall(SOURCE,MUNICIPAL,now,'Euskadi');
  call.id=stableId(SOURCE,'oficial-fontaneria-2026');
  call.title='Oficial de Fontanería · 2026';
  call.organization='Ayuntamiento de Galdakao';call.location='Galdakao';call.province='Bizkaia';
  call.category='Servicios';call.group='C2';call.places=1;call.status='Cerrada';
  call.educationText='Graduado en Educación Secundaria Obligatoria, Graduado Escolar, Formación Profesional de Grado Medio o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.language=null;call.languageStatus='unknown';
  call.requirements=[call.educationText];
  call.deadline='2026-05-28';call.syllabusUrl=BASES;
  call.description='Una plaza laboral fija C2 de Oficial de Fontanería por concurso-oposición de turno libre. El perfil lingüístico 1 no es preceptivo. El BOB 31/2026 contiene las bases y el temario en el anexo I; la ficha oficial de Euskadi y el municipio indican solicitudes del 30/04/2026 al 28/05/2026. La inscripción está cerrada y el proceso sigue en trámite. El BOB PDF se verificó manualmente, pero el cliente automatizado recibe una página de verificación humana; este conector comprueba la ficha de Euskadi, el enlace municipal y el anuncio BOE. Sólo cubre este proceso histórico.';
  call.documents=[
    {title:'BOB 31/2026 · bases y temario (II-687)',url:BASES,kind:'bases',checkedAt:'2026-12-16T14:17:00Z',sha256:'a27c1897f6bab3ad9c593d8a8c0d4ace3cf7f2a7d8abaa9b96c036dec8cf1782'},
    {title:'BOE 104/2026 · convocatoria (BOE-A-2026-9331)',url:BOE,kind:'guia',checkedAt:now,sha256:boeHash}
  ];
  call.sourceHash=hash(municipalHtml+euskadiHtml+boeHash);
  return callSchema.parse(call);
}

export async function scrapeGaldakaoFontanero2026(client:OfficialClient,now:string):Promise<Call[]> {
  const municipal=await client.text(MUNICIPAL);
  const euskadi=await client.text(EUSKADI);
  const boe=await pdfText(client,BOE);
  return [parseGaldakaoFontanero2026(municipal,euskadi,boe.text,boe.sha256,now)];
}
