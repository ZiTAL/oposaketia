import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='getaria-police-2025';
export const PAGE='https://zumaia.eus/eu/iragarki-taula/lan-eskaintza-publikoa/zumaiako-udaleko-udaltzain-kategoriako-hiru-plaza-azpeitiko-udaleko-udaltzain-kategoriako-plaza-bat-eta-getariako-udaleko-udaltzaingoko-zerbitzuko-agente-plaza-bat';
export const SEAT='https://uzt.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6705/0/81/ver?idioma=eu';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2025/05/12/c2503274.pdf';
export const BOE='https://www.boe.es/boe/dias/2025/05/22/pdfs/BOE-A-2025-10144.pdf';
const BASES_HASH='6b2ef01347078e5a772b71ec197ab0573a3ef63234eb5fb22dd3957cafdc8efc';
const BOE_HASH='c16805b4c352a031294ac7d7b6152cb3de77ecaf03e858316b75af4b4637dfb2';

export function parseGetariaPolice2025(html:string,seatHtml:string,basesText:string,basesHash:string,boeText:string,boeHash:string,now:string):Call {
  const $=load(html);
  const seat=load(seatHtml);
  const pageLinks=new Set($('a[href]').toArray().map(a=>new URL($(a).attr('href')!,PAGE).href));
  const seatLinks=new Set(seat('a[href]').toArray().map(a=>new URL(seat(a).attr('href')!,SEAT).href));
  const page=clean($('body').text()),seatText=clean(seat('body').text()),bases=clean(basesText),boe=clean(boeText);
  if(!pageLinks.has(SEAT)||!seatLinks.has(BASES)
    ||![...seatLinks].some(url=>url.replace('https://boe.es/','https://www.boe.es/')===BOE)
    ||!page.includes('2025ILAK0001')
    ||!page.includes('Getariako Udaleko Udaltzaingoko Zerbitzuko Agente plaza bat')
    ||!seatText.includes('2025ILAK0001')
    ||!seatText.includes('Getariako Udaleko Udaltzain kategoriako plaza bat')
    ||!seatText.includes('2025/05/23')||!seatText.includes('2025/06/19')
    ||basesHash!==BASES_HASH||boeHash!==BOE_HASH
    ||!bases.includes('GAO-I-2025-03274')
    ||!bases.includes('c) Getaria:')
    ||!bases.includes('Número de plazas: 1.')
    ||!bases.includes('Categoría: Agente de Servicio.')
    ||!bases.includes('Perfil lingüístico: 2, con fecha de preceptividad vencida.')
    ||!bases.includes('Como mínimo, título de Bachiller o de Técnico/a')
    ||!bases.includes('Para todas las plazas convocadas: permiso de turismo de')
    ||!bases.includes('ANEXO I')||!bases.includes('TEMARIO')
    ||!boe.includes('BOE-A-2025-10144')
    ||!boe.includes('Una plaza de Agente del Servicio de la Policía Local del Ayuntamiento de Getaria')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Getaria: revisar la plaza conjunta de policía local de 2025');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'getaria-police-service-agent-2025');
  call.title='Agente del Servicio de la Policía Local · Getaria 2025';
  call.organization='Ayuntamiento de Getaria';call.location='Getaria';call.province='Gipuzkoa';
  call.category='Servicios';call.group='C1';call.places=1;
  call.educationText='Título de Bachiller o de Técnico/a, como mínimo, o derechos abonados para obtenerlo.';
  call.acceptedQualifications=['bachiller'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Nacionalidad española.','Perfil lingüístico 2 de euskera, acreditable también mediante la prueba del proceso.','Permiso de conducir B vigente al cierre de solicitudes.'];
  call.deadline='2025-06-19';call.status='Cerrada';call.syllabusUrl=BASES;call.topics=[];
  call.description='Una plaza funcionarial C1 de Getaria en la convocatoria conjunta gestionada por Zumaia, mediante concurso-oposición libre. El ayuntamiento gestor publicó la inscripción del 23 de mayo al 19 de junio de 2025, ya cerrada. Las bases incluyen un temario general y la opción específica de Getaria; no se extraen temas del PDF bilingüe a dos columnas. No se atribuye a Getaria el permiso A2, exigido sólo para Zumaia. La convocatoria prevé una bolsa, cuya vigencia actual no se ha verificado. No acredita una vacante actual ni cubre otros procesos de Getaria.';
  call.documents=[
    {title:'BOG 87/2025 · convocatoria conjunta, bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2025-10144 · anuncio y plazo',url:BOE,kind:'guia',checkedAt:now,sha256:boeHash},
  ];
  call.sourceHash=hash(html+seatHtml+basesHash+boeHash);
  return callSchema.parse(call);
}

export async function scrapeGetariaPolice2025(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const seatHtml=await client.text(SEAT);
  const bases=await pdfText(client,BASES);
  const boe=await pdfText(client,BOE);
  return [parseGetariaPolice2025(html,seatHtml,bases.text,bases.sha256,boe.text,boe.sha256,now)];
}
