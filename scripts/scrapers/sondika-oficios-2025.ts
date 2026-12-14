import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='sondika-oficios-2025';
export const PAGE='https://www.sondika.eus/es-ES/Servicios/Trabajo/Paginas/personal-de-oficios.aspx';
export const BASES='https://www.sondika.eus/es-ES/Servicios/Trabajo/Documents/20250211-bases-personal-oficios.pdf';
export const BOE='https://www.sondika.eus/es-ES/Servicios/Trabajo/Documents/20250515-boe-sondika-personal-oficios.pdf';
const BASES_SHA256='69979d3a32585d164ef3b00e342ad98863c3b15a5c80f87ffa5e08cc78264307';
const BOE_SHA256='60b1e48d355363bb7510b490f8ecb8d058b0995b606ce79b1e2632a359f4c63c';

export function parseSondikaOficios2025(pageHtml:string,basesText:string,basesHash:string,boeText:string,boeHash:string,now:string):Call {
  const $=load(pageHtml);
  const page=clean($('#main-content').text());
  const links=new Set($('#main-content a[href]').toArray().map(element=>new URL($(element).attr('href')!,PAGE).href));
  const bases=clean(basesText),boe=clean(boeText);
  if(!page.includes('Personal de oficios')||!page.includes('Fecha inicio: 16/05/2025')
    ||!page.includes('Fecha fin: 16/06/2025')||!links.has(BASES)||!links.has(BOE)
    ||basesHash!==BASES_SHA256||!bases.includes('BOB-2025a003-(II-27)')
    ||!bases.includes('DOS PLAZAS DE PERSONAL DE OFICIOS')
    ||!bases.includes('Perfil Lingüístico de Euskera 1')||!bases.includes('TEMARIO')
    ||boeHash!==BOE_SHA256||!boe.includes('BOE-A-2025-9553')
    ||!boe.includes('Dos plazas de Personal de oficios')||!boe.includes('veinte días hábiles'))
    throw new Error('Sondika personal de oficios call or official documents changed');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'personal-oficios-2025');
  call.title='Personal de oficios · 2025';
  call.organization='Ayuntamiento de Sondika';call.location='Sondika';call.province='Bizkaia';
  call.category='Servicios';call.group='AP';call.places=2;call.status='Cerrada';
  call.language=null;call.languageStatus='unknown';
  call.requirements=['Perfil lingüístico 1 de euskera preceptivo, acreditable durante el proceso.','Consulta las bases para los demás requisitos de acceso.'];
  call.syllabusUrl=BASES;
  call.description='Dos plazas de personal de oficios del subgrupo Agrupaciones Profesionales por concurso-oposición de turno libre. Las bases específicas exigen PL1, acreditable durante el proceso, y contienen el temario en el anexo I. El BOE publicó la convocatoria el 15/05/2025 y estableció veinte días hábiles desde el día siguiente. La página municipal indica fin el 16/06/2025, mientras la ficha de Euskadi indica 13/06/2025; no se adopta una fecha absoluta. El plazo está cerrado y el proceso sigue publicando actuaciones. Consulta las bases para los requisitos completos. Esta fuente sólo cubre este proceso municipal.';
  call.documents=[
    {title:'BOB 3/2025 · convocatoria, bases y temario (II-27)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE 117/2025 · convocatoria (BOE-A-2025-9553)',url:BOE,kind:'guia',checkedAt:now,sha256:boeHash}
  ];
  call.sourceHash=hash(pageHtml+basesHash+boeHash);
  return callSchema.parse(call);
}

export async function scrapeSondikaOficios2025(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  const boe=await pdfText(client,BOE);
  return [parseSondikaOficios2025(page,bases.text,bases.sha256,boe.text,boe.sha256,now)];
}
