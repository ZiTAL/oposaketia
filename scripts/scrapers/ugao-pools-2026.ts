import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='ugao-pools-2026';
export const INDEX='https://www.ugao-miraballes.eus/es-ES/Servicios/Empleopublico/Paginas/Empleopublico.aspx';
export const APAREJADOR='https://www.ugao-miraballes.eus/es-ES/Servicios/Empleopublico/Paginas/bolsa-trabajo-aparejador.aspx';
export const ECONOMIST='https://www.ugao-miraballes.eus/es-ES/Servicios/Empleopublico/Paginas/bolsa-trabajo-economista.aspx';
export const APAREJADOR_BASES='https://www.ugao-miraballes.eus/es-ES/Servicios/Empleopublico/2026_bolsa_trabajo_aparejador/20260216-bases-convocatoria-bolsa-aparejador_BOB.pdf';
export const ECONOMIST_BASES='https://www.ugao-miraballes.eus/es-ES/Servicios/Empleopublico/bolsa_trabajo_economista/20260310-bases-reguladoras-y-convocatoria.pdf';
export const ECONOMIST_CORRECTION='https://www.ugao-miraballes.eus/es-ES/Servicios/Empleopublico/bolsa_trabajo_economista/20260525-correccion-de-error-material-en-la-valoracion-definitiva-de-meritos.pdf';
const APAREJADOR_HASH='fb876eb8d7eb8f2331b7d09beb047a0d5a8716beda861c56555161ac4069b21e';
const ECONOMIST_HASH='e7d59003b3e154537d9b7cf44cc6e5fe30621ffa88947c07179966934e159ff4';
const CORRECTION_HASH='7282bad21ebd90fad0b812a8fac8adb5309dcda1090bb9302208e7877c9b3065';

function linked(html:string,base:string,target:string) {
  const $=load(html);
  return $('a[href]').toArray().some(element=>new URL($(element).attr('href')!,base).href===target);
}

export function parseUgaoPools2026(index:string,aparejador:string,economist:string,aparejadorText:string,aparejadorHash:string,economistText:string,economistHash:string,correction:Buffer,now:string):Call[] {
  const a=clean(aparejadorText),e=clean(economistText),correctionHash=hash(correction);
  if(!linked(index,INDEX,APAREJADOR)||!linked(index,INDEX,ECONOMIST)
    ||!linked(aparejador,APAREJADOR,APAREJADOR_BASES)
    ||!linked(economist,ECONOMIST,ECONOMIST_BASES)||!linked(economist,ECONOMIST,ECONOMIST_CORRECTION)
    ||!clean(load(aparejador).text()).includes('Calificación final')
    ||!clean(load(economist).text()).includes('Calificación final')
    ||aparejadorHash!==APAREJADOR_HASH||economistHash!==ECONOMIST_HASH||correctionHash!==CORRECTION_HASH
    ||!correction.subarray(0,5).equals(Buffer.from('%PDF-'))
    ||!a.includes('BOB-2026a031-(II-765)')||!a.includes('bolsa de trabajo de personal temporal con la categoría de Aparejador/a')
    ||!e.includes('BOB-2026a047-(II-1142)')||!e.includes('bolsa de trabajo de personal temporal con la categoría de Economista')
    ||!e.includes('Perfil Lingüístico 2 (PL2)')) throw new Error('Las bolsas municipales de Ugao-Miraballes 2026 requieren revisión');

  const first=baseCall(SOURCE,APAREJADOR,now,'Euskadi');
  first.id=stableId(SOURCE,'aparejador-pool-2026');
  first.title='Bolsa temporal de Aparejador/a · 2026';
  first.organization='Ayuntamiento de Ugao-Miraballes';first.location='Ugao-Miraballes';first.province='Bizkaia';
  first.category='Servicios';first.group='A2';first.places=null;
  first.educationText='Título universitario oficial de Arquitecto Técnico, Aparejador o Grado en Ingeniería de Edificación.';
  first.acceptedQualifications=[];first.language=null;first.languageStatus='known';
  first.requirements=[first.educationText,'El euskera se valora como mérito; las bases no establecen un perfil preceptivo.'];
  first.deadline=null;first.status='Cerrada';
  first.description='Bolsa temporal por concurso de méritos, publicada en BOB 31/2026. La noticia municipal fijó solicitudes del 17/02 al 02/03/2026; el proceso publica calificación final. No se acredita la vigencia actual de la bolsa ni una plaza fija. Sin temario de examen.';
  first.documents=[{title:'BOB 31/2026 · bases de la bolsa de Aparejador/a',url:APAREJADOR_BASES,kind:'bases',checkedAt:now,sha256:aparejadorHash}];
  first.sourceHash=hash(aparejadorHash);

  const second=baseCall(SOURCE,ECONOMIST,now,'Euskadi');
  second.id=stableId(SOURCE,'economist-pool-2026');
  second.title='Bolsa temporal de Economista · 2026';
  second.organization='Ayuntamiento de Ugao-Miraballes';second.location='Ugao-Miraballes';second.province='Bizkaia';
  second.category='Administración';second.group='A1';second.places=null;
  second.educationText='Licenciatura o Grado universitario en Economía, Administración y Dirección de Empresas o Ciencias Actuariales y Financieras, o titulaciones equivalentes.';
  second.acceptedQualifications=['economia','ade'];second.language={name:'euskera',level:'B2'};second.languageStatus='known';
  second.requirements=[second.educationText,'Perfil lingüístico 2 de euskera (B2) exigido en las bases.'];
  second.deadline=null;second.status='Cerrada';
  second.description='Bolsa temporal por concurso de méritos, publicada en BOB 47/2026. La noticia y el tablón municipales señalan solicitudes del 11/03 al 25/03/2026; la ficha de Gazteaukera indica 24/03/2026, por lo que no se fija una fecha única en el catálogo. El proceso publica calificación final y corrección de méritos. No se acredita la vigencia actual de la bolsa ni una plaza fija. Sin temario de examen.';
  second.documents=[
    {title:'BOB 47/2026 · bases de la bolsa de Economista',url:ECONOMIST_BASES,kind:'bases',checkedAt:now,sha256:economistHash},
    {title:'Corrección municipal de valoración definitiva de méritos',url:ECONOMIST_CORRECTION,kind:'guia',checkedAt:now,sha256:correctionHash},
  ];
  second.sourceHash=hash(economistHash+correctionHash);
  return [callSchema.parse(first),callSchema.parse(second)];
}

export async function scrapeUgaoPools2026(client:OfficialClient,now:string):Promise<Call[]> {
  const index=await client.text(INDEX);
  const aparejador=await client.text(APAREJADOR);
  const economist=await client.text(ECONOMIST);
  const a=await pdfText(client,APAREJADOR_BASES);
  const e=await pdfText(client,ECONOMIST_BASES);
  const correction=(await client.get(ECONOMIST_CORRECTION)).body;
  return parseUgaoPools2026(index,aparejador,economist,a.text,a.sha256,e.text,e.sha256,correction,now);
}
