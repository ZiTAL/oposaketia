import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='erandio-social-worker-2023';
export const PAGE='https://www.euskadi.eus/web01-sedeopec/es/contenidos/empleo_publico/erandio_trabaj_soci/es_def/index.shtml';
export const GENERAL='https://www.euskadi.eus/contenidos/empleo_publico/erandio_trabaj_soci/es_def/adjuntos/Bases_generales_erandio_estabili.pdf';
export const SPECIFIC='https://www.euskadi.eus/contenidos/empleo_publico/erandio_trabaj_soci/es_def/adjuntos/Bases_Erandio_Trab_Soci.pdf';
const GENERAL_SHA256='414144b1d3048a297f0b7604560325280030d9ebc97353cff314ace5aa1de898';
const SPECIFIC_SHA256='9269b0e83410040b4322a159145a01245325a36bad138bd6b4ee182f79fd866c';

export function parseErandioSocialWorker2023(html:string,generalText:string,generalHash:string,specificText:string,specificHash:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const links=new Set($('a[href]').toArray().map(element=>new URL($(element).attr('href')!,PAGE).href));
  const general=clean(generalText),specific=clean(specificText);
  if(!page.includes('Ayuntamiento de Erandio')||!page.includes('Trabajador/a social')
    ||!page.includes('11/10/2023')||!page.includes('09/11/2023')||!page.includes('Nº Plazas: 2')
    ||!links.has(GENERAL)||!links.has(SPECIFIC)
    ||generalHash!==GENERAL_SHA256||specificHash!==SPECIFIC_SHA256
    ||!general.includes('BOB-2022a237-(II-5513)')||!general.includes('Ayuntamiento de Erandio')
    ||!specific.includes('BOB-2022a241-(II-5627)')||!specific.includes('Ayuntamiento de Erandio')
    ||!specific.includes('2 plazas de Trabajador/a Social')||!specific.includes('acceso libre por concurso')
    ||!specific.includes('DIPLOMATURA O')||!specific.includes('GRADO TRABAJO')
    ||!specific.includes('26/04/2018')||!specific.includes('perfil lingüístico de euskera 3')
    ||!specific.includes('carácter no preceptivo'))
    throw new Error('Erandio social worker listing or official bases changed');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'trabajador-social-estabilizacion-2023');
  call.title='Trabajador/a social · estabilización 2023';
  call.organization='Ayuntamiento de Erandio';call.location='Erandio';call.province='Bizkaia';
  call.category='Servicios';call.group='A2';call.places=2;call.status='Cerrada';call.deadline='2023-11-09';
  call.educationText='Grado o título universitario medio o equivalente; para adjudicar los puestos, Diplomatura o Grado en Trabajo Social o equivalente.';
  call.acceptedQualifications=['trabajo-social'];
  call.language=null;call.languageStatus='known';
  call.requirements=[call.educationText,'Ambos puestos tienen PL3: uno preceptivo y otro no preceptivo. Consulta las bases para la acreditación y adjudicación.'];
  call.syllabusUrl=null;call.topics=[];
  call.description='Dos plazas funcionariales A2 de trabajador/a social por concurso libre de estabilización, según la ficha de Euskadi, el anuncio y la tabla de puestos de las bases. El apartado 1 de esas bases dice de forma contradictoria «1 plaza». La ficha indica solicitudes del 11/10/2023 al 09/11/2023. Las bases asignan PL3 preceptivo a un puesto y no preceptivo al otro; no hay temario de oposición ni bolsa de empleo. Proceso histórico cerrado; esta fuente no acredita vacantes actuales ni cubre otros procesos de Erandio.';
  call.documents=[
    {title:'BOB 237/2022 · bases generales de estabilización (II-5513)',url:GENERAL,kind:'bases',checkedAt:now,sha256:generalHash},
    {title:'BOB 241/2022 · bases específicas de trabajador/a social (II-5627)',url:SPECIFIC,kind:'bases',checkedAt:now,sha256:specificHash},
  ];
  call.sourceHash=hash(html+generalHash+specificHash);
  return callSchema.parse(call);
}

export async function scrapeErandioSocialWorker2023(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const general=await pdfText(client,GENERAL);
  const specific=await pdfText(client,SPECIFIC);
  return [parseErandioSocialWorker2023(html,general.text,general.sha256,specific.text,specific.sha256,now)];
}
