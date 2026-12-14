import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='derio-tag-2024';
export const PAGE='https://www.euskadi.eus/empleo_publico/tecnicoa-de-administracion-general/derio/web01-sedeopec/es/';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/derio_aot/es_def/adjuntos/Derio_AOT_cas.pdf';
const BASES_SHA256='cd9f0a30e9e46328235c1283ecf9bc24bcbcd69f58292039503c1e8f0a7db612';

export function parseDerioTag2024(html:string,pdf:string,sha256:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const bases=clean(pdf);
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  if(!linked||!page.includes('Ayuntamiento de Derio')||!page.includes('Técnico/a de Administración General')
    ||!page.includes('23/01/2024 - 19/02/2024')||!page.includes('Nº Plazas: 1')
    ||sha256!==BASES_SHA256||!bases.includes('BOB-2024a005-(II-58)')
    ||!bases.includes('Ayuntamiento de Derio')||!bases.includes('concurso-oposición libre')
    ||!bases.includes('Subgrupo: A1')||!bases.includes('N.º de vacantes: 1')
    ||!bases.includes('Perﬁl Lingüístico: 3')||!bases.includes('TEMARIO'))
    throw new Error('Derio TAG call or official bases changed');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'tecnico-administracion-general-2024');
  call.title='Técnico/a de Administración General · convocatoria 2024';
  call.organization='Ayuntamiento de Derio';call.location='Derio';call.province='Bizkaia';
  call.category='Administración';call.group='A1';call.places=1;call.status='Cerrada';
  call.deadline='2024-02-19';
  call.educationText='Grado o licenciatura en Derecho, Ciencias Políticas, Económicas o Empresariales, o título de Intendente Mercantil o Actuario.';
  call.acceptedQualifications=[];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 3 de euskera preceptivo; consulta las bases para la forma y el momento de acreditación.'];
  call.syllabusUrl=BASES;
  call.description='Una plaza funcionarial A1 de Técnico/a de Administración General por concurso-oposición libre. La ficha de Euskadi indica solicitudes del 23/01/2024 al 19/02/2024. Las bases corregidas del BOB 5/2024 contienen el temario en el anexo I; este conector no extrae temas individuales ni acredita vacantes actuales.';
  call.documents=[{title:'BOB 5/2024 · bases corregidas y temario (II-58)',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(html+sha256);
  return callSchema.parse(call);
}

export async function scrapeDerioTag2024(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseDerioTag2024(html,bases.text,bases.sha256,now)];
}
