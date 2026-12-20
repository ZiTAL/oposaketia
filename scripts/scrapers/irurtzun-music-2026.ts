import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,stableId} from './shared';

const SOURCE='irurtzun-music-2026';
const ROOT='https://www.irurtzun.eus';
const processes=[
  {slug:'flauta-travesera-convocatoria',title:'Profesor/a de flauta travesera',document:'Resolucion-No-420-de-15_09_2026-_EBAZPENA_-RESOLUCION_-SEGRA-143604.pdf',sha256:'60c8115df2439316988b8db65ff4a0941ebdc8aae502ef5d18f419b7db42143b'},
  {slug:'convocatoria-profesor-a-lenguaje-musical',title:'Profesor/a de lenguaje musical',document:'Propuesta-de-resolucion-_EBAZPENA_-RESOLUCION_-SEGRA-143810.pdf',sha256:'5dfc02f233f409a47380f72fb0329cfb19a819a83677e8ee16c19d56bc393c31'},
] as const;
export const IRURTZUN_MUSIC_PROCESSES=processes;

export function parseIrurtzunMusic2026(slug:typeof processes[number]['slug'],html:string,documentHash:string,now:string):Call{
  const process=processes.find(item=>item.slug===slug);
  if(!process)throw new Error('Irurtzungo musika-deialdi ezezaguna');
  const page=`${ROOT}/${slug}/`;
  const document=`${ROOT}/wp-content/uploads/sites/28/2026/09/${process.document}`;
  const $=load(html);
  const links=new Set($('a[href]').toArray().map(node=>new URL($(node).attr('href')!,page).href.replace(/^http:/,'https:')));
  if(!links.has(document)||documentHash!==process.sha256||!$('body').text().includes(slug==='flauta-travesera-convocatoria'?'Resolución Nº 420':'Propuesta de resolución'))
    throw new Error('Irurtzungo musika-deialdia edo udal-agiria aldatu da');
  const call=baseCall(SOURCE,page,now,'Navarra');
  call.id=stableId(SOURCE,slug);
  call.title=process.title;
  call.organization='Ayuntamiento de Irurtzun / Irurtzungo Udala';
  call.location='Irurtzun';call.province='Navarra';
  call.category='Educación';call.group='Sin clasificar';call.places=null;
  call.educationText='La resolución municipal especifica la titulación musical de la especialidad; consulte el documento oficial.';
  call.acceptedQualifications=[];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.requirements=['Inscripción en el Servicio Navarro de Empleo o el Servicio Público de Empleo Estatal.','Euskera C1 o superación de la prueba de conocimiento prevista en la resolución.'];
  call.deadline=null;call.status='Pendiente de confirmar';
  call.description='Selección municipal de 2026 para contratación laboral temporal en la Escuela de Música mediante concurso-oposición. La resolución oficial fija los criterios. No se publica aquí una fecha límite absoluta ni un temario inferido. Este conector cubre sólo esta especialidad.';
  call.sourceHash=hash(html+documentHash);
  call.documents=[{title:'Resolución municipal de 2026 · criterios de selección',url:document,kind:'bases',checkedAt:now,sha256:documentHash}];
  return callSchema.parse(call);
}

export async function scrapeIrurtzunMusic2026(client:OfficialClient,now:string):Promise<Call[]>{
  const calls:Call[]=[];
  for(const process of processes){
    const page=`${ROOT}/${process.slug}/`;
    const document=`${ROOT}/wp-content/uploads/sites/28/2026/09/${process.document}`;
    const html=await client.text(page);
    const pdf=await client.get(document);
    if(!pdf.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Irurtzungo udal-agiria ez da PDF');
    calls.push(parseIrurtzunMusic2026(process.slug,html,hash(pdf.body),now));
  }
  return calls;
}
