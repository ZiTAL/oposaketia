import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='eskoriatza-economic-technician-2026';
export const PAGE='https://eskoriatza.eus/udala/enplegua/zerbitzu-ekonomikoetako-erdi-mailako-teknikaria-2026/';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2026/04/14/c2601948.pdf';
export const CORRECTION='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2026/05/15/c2602938.pdf';
export const BOE='https://www.boe.es/boe/dias/2026/04/22/pdfs/BOE-A-2026-8836.pdf';
const BASES_HASH='823e335106e497658ddb4418aa67ef71ad605b17450b44ee1d83b27771f541d2';
const CORRECTION_HASH='4fa7a2b5695e92c14135b4bdd62a0c2014ade3c15628ca5a427429c898789cce';
const BOE_HASH='4aa17d7d08c8e159a9c80609e39ea0ad5618fd09a1012b81fb54878bf43e8603';

export function parseEskoriatzaEconomicTechnician2026(html:string,basesText:string,basesHash:string,correctionText:string,correctionHash:string,boeText:string,boeHash:string,now:string):Call {
  const $=load(html);
  const links=new Set($('a[href]').toArray().map(element=>new URL($(element).attr('href')!,PAGE).href));
  const page=clean($('body').text());
  const bases=clean(basesText),correction=clean(correctionText),boe=clean(boeText);
  if(![BASES,CORRECTION,BOE].every(url=>links.has(url))
    ||!page.includes('Zerbitzu ekonomikoetako erdi mailako teknikaria (2026)')
    ||!page.includes('Eskaerak aurkezteko epea: apirilaren 23tik maiatzaren 21era')
    ||basesHash!==BASES_HASH||correctionHash!==CORRECTION_HASH||boeHash!==BOE_HASH
    ||!bases.includes('AYUNTAMIENTO DE ESKORIATZA')
    ||!bases.includes('Titulación específica exigida: Diplomatura en económicas o')
    ||!bases.includes('grado equivalente')
    ||!bases.includes('perfil lingüístico C1C1')
    ||!bases.includes('grupo A2')
    ||!correction.includes('Corrección de errores de las bases')
    ||!correction.includes('Técnico/a Medio de Servicios Económicos')
    ||!boe.includes('BOE-A-2026-8836')
    ||!boe.includes('Ayuntamiento de Eskoriatza')
    ||!boe.includes('Una plaza de Técnico/a Medio de Servicios Económicos')
    ||!boe.includes('concurso-oposición, en turno libre')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Eskoriatza: revisar la plaza de servicios económicos de 2026 y sus documentos');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'economic-technician-2026');
  call.title='Técnico/a medio de Servicios Económicos · 2026';
  call.organization='Ayuntamiento de Eskoriatza';call.location='Eskoriatza';call.province='Gipuzkoa';
  call.category='Administración';call.group='A2';call.places=1;
  call.educationText='Diplomatura en Económicas o grado equivalente, en los términos de las bases.';
  call.acceptedQualifications=[];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico C1C1 de euskera, acreditable mediante certificado equivalente o la prueba prevista en la convocatoria.'];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;call.topics=[];
  call.description='Una plaza funcionarial A2 de técnico/a medio de Servicios Económicos por concurso-oposición libre. El BOE de 22 de abril de 2026 abrió veinte días hábiles desde el día siguiente; la página municipal publicó el período del 23 de abril al 21 de mayo, ya cerrado. Las bases incluyen un temario y fueron corregidas el 15 de mayo de 2026. No se extraen temas del PDF bilingüe a dos columnas. No acredita una vacante actual ni cubre los otros procesos del portal.';
  call.documents=[
    {title:'BOG 67/2026 · convocatoria, bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOG 89/2026 · corrección de las bases',url:CORRECTION,kind:'bases',checkedAt:now,sha256:correctionHash},
    {title:'BOE-A-2026-8836 · anuncio y plazo',url:BOE,kind:'guia',checkedAt:now,sha256:boeHash},
  ];
  call.sourceHash=hash(html+basesHash+correctionHash+boeHash);
  return callSchema.parse(call);
}

export async function scrapeEskoriatzaEconomicTechnician2026(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  const correction=await pdfText(client,CORRECTION);
  const boe=await pdfText(client,BOE);
  return [parseEskoriatzaEconomicTechnician2026(html,bases.text,bases.sha256,correction.text,correction.sha256,boe.text,boe.sha256,now)];
}
