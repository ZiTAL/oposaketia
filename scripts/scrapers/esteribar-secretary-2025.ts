import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,pdfText,stableId} from './shared';

const SOURCE='esteribar-secretary-2025';
const PAGE='https://www.esteribar.org/esteribar.esp/oferta-de-empleo-seleccion-y-provision-temporal-mediante-el-sistema-de-concurso-oposicion-de-la-plaza-de-secretaria-intervencion/';
const RESOLUTION='https://esteribar.org/esteribar.esp/wp-content/uploads/2024/12/RESOLUCION-2024-0583-Resolucion-de-Alcaldia-aprobando-convocatoria-y-bases.pdf';
const BASES='https://esteribar.org/esteribar.esp/wp-content/uploads/2024/12/Condicionado-para-cubrir-temporalmente-el-puesto-de-trabajo-de-Secretaria-Intervencion.pdf';
const RESOLUTION_HASH='5a4c1edb07d46a3cad83217e675fd1f2c7b074b709e9e4a24f5bf2e2fa0d423a';
const BASES_HASH='bc0b5eaaa436e7f3d1a78d07563ecbfb895da84de4fb530a8e23bae435b4b17f';
const EDUCATION='Grado en Derecho; Grado en Ciencias Políticas y de la Administración; Licenciatura en Sociología; Licenciatura en Ciencias Políticas y Sociología; o títulos de grado correspondientes o equivalentes, según las bases.';

export function parseEsteribarSecretary2025(pageHtml:string,resolutionText:string,resolutionHash:string,basesText:string,basesHash:string,now:string):Call{
  const $=load(pageHtml),article=$('article').first();
  const links=new Set(article.find('a[href]').toArray().map(element=>{
    const url=new URL($(element).attr('href')!,PAGE);url.protocol='https:';return url.href;
  }));
  const articleText=clean(article.text());
  const resolution=clean(resolutionText),bases=clean(basesText);
  if(!articleText.includes('SELECCIÓN Y PROVISIÓN TEMPORAL')
    ||!articleText.includes('SECRETARÍA-INTERVENCIÓN')
    ||!links.has(RESOLUTION)||!links.has(BASES)
    ||resolutionHash!==RESOLUTION_HASH||basesHash!==BASES_HASH
    ||!resolution.includes('puesto de trabajo de Secretaría-Intervención de este Ayuntamiento de Esteribar')
    ||!resolution.includes('concurso-oposición')
    ||!bases.includes('puesto de Secretaría-Intervención del')
    ||!bases.includes('Ayuntamiento de Esteribar')
    ||!bases.includes('Grado en Derecho')
    ||!bases.includes('Grado en Ciencias Políticas y de la Administración')
    ||!bases.includes('Licenciatura en Sociología')
    ||!bases.includes('Licenciatura en Ciencias')
    ||!bases.includes('Políticas y Sociología')
    ||!bases.includes('nivel C-1')
    ||!bases.includes('10 de enero de 2025'))
    throw new Error('Esteribarko idazkaritza-kontuhartzailetzako deialdia edo oinarriak aldatu dira');

  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'2024-0583-secretary-intervention');
  call.title='Secretaría-Intervención · provisión temporal por concurso-oposición';
  call.organization='Ayuntamiento de Esteribar';call.location='Esteribar';call.province='Navarra';
  call.category='Administración';call.group='';call.places=1;
  call.educationText=EDUCATION;call.acceptedQualifications=educationIds(EDUCATION);
  call.requirements=[EDUCATION,'Conocimiento de euskera C1, EGA o equivalente, acreditado por título o prueba.'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.deadline='2025-01-10';call.status='Cerrada';
  call.description='Resolución municipal 2024-0583 para cubrir temporalmente la Secretaría-Intervención y constituir una lista de sustituciones. Las bases fijan el 10/01/2025 a las 23:59 como cierre de solicitudes; el proceso es histórico. No se publica un temario numerado en estas bases.';
  call.sourceHash=hash(pageHtml+RESOLUTION_HASH+BASES_HASH);
  call.documents=[
    {title:'Resolución de Alcaldía 2024-0583',url:RESOLUTION,kind:'bases',checkedAt:now,sha256:RESOLUTION_HASH},
    {title:'Condicionado de Secretaría-Intervención',url:BASES,kind:'bases',checkedAt:now,sha256:BASES_HASH},
  ];
  return callSchema.parse(call);
}

export async function scrapeEsteribarSecretary2025(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PAGE);
  const resolution=await pdfText(client,RESOLUTION),bases=await pdfText(client,BASES);
  return [parseEsteribarSecretary2025(page,resolution.text,resolution.sha256,bases.text,bases.sha256,now)];
}
