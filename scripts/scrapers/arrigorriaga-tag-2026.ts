import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='arrigorriaga-tag-2026';
export const PAGE='https://www.arrigorriaga.eus/eu/udala/lan-eskaintza-publikoa';
export const FOLDER='https://www.arrigorriaga.eus/api/v1/folder/512/recursive/';
export const FILES='https://www.arrigorriaga.eus/api/v1/file/?folder=704';
export const BASES='https://www.arrigorriaga.eus/media/filer_public/22/3e/223ec358-e750-4b49-ae9e-a3e5b622dd92/01-bases-del-proceso-selectivo-eus.pdf';
export const BOE='https://www.arrigorriaga.eus/media/filer_public/55/4a/554ac0dd-0178-4c46-abd5-52ca9e7fde3a/03-oposiciones-concursos.pdf';
export const RESULTS='https://www.arrigorriaga.eus/media/filer_public/20/49/20498915-1dba-42b6-9921-eab072de4f55/11-20261215_beste_1-_1_ariketa-behin_betiko_emaitzak-_tag.pdf';
const BASES_HASH='9d59a69ef13dc0d77d5b8649ac965e56d1986c8757706bfeb55ac416b3b77200';
const BOE_HASH='63b3eb76e8f2139ca16f82371700702698ae8f23272626553d47762fd46471e2';
const RESULTS_HASH='c7fd2ebe30d12f63817d068b26a04bdbccc94bbc40cfef43738c7fc5486c6bc3';

export function parseArrigorriagaTag2026(pageHtml:string,folderJson:string,filesJson:string,basesText:string,basesHash:string,boeText:string,boeHash:string,resultsText:string,resultsHash:string,now:string):Call{
  const $=load(pageHtml);
  const widgets=$('script.file-list-widget-config').toArray().map(node=>{try{return JSON.parse($(node).html()??'')}catch{return {}}});
  const folder=JSON.parse(folderJson) as {id:number;children:{id:number;name:string}[]};
  const files=JSON.parse(filesJson) as {results:{id:number;url:string;description:string}[]};
  const linked=(id:number,url:string)=>files.results.some(file=>file.id===id&&new URL(file.url,PAGE).href===url);
  const bases=clean(basesText),boe=clean(boeText),results=clean(resultsText);
  if(!widgets.some(widget=>widget.folder_id===512&&widget.base_url==='/api/v1/')
    ||folder.id!==512||!folder.children.some(child=>child.id===704&&/AOT|TAG/.test(child.name))
    ||!linked(5211,BASES)||!linked(5213,BOE)||!linked(5263,RESULTS)
    ||!files.results.some(file=>file.id===5213&&file.description.includes('2026-07-09tik 2026-08-07ra'))
    ||basesHash!==BASES_HASH||boeHash!==BOE_HASH||resultsHash!==RESULTS_HASH
    ||!bases.includes('BAO-2026a122-(II-3480)')||!bases.includes('Administrazio orokorreko teknikaria')
    ||!bases.includes('Sailkapen-taldea: A1')||!bases.includes('4. hizkuntza-eskakizuna')
    ||!bases.includes('Unibertsitateko gradu-titulua edo baliokidea')||!bases.includes('GAI-ZERRENDA')
    ||!boe.includes('BOE-A-2026-14822')||!boe.includes('Técnico/a Administración General (Oficina Técnica)')
    ||!results.includes('RESULTADOS DEFINITIVOS DEL')
    ||!results.includes('DEL AYUNTAMIENTO DE')||!results.includes('ARRIGORRIAGA'))
    throw new Error('Arrigorriagako 2026ko bulego teknikoko AOT deialdia berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'tag-oficina-tecnica-2026');
  call.title='Técnico/a de Administración General (Oficina Técnica) · 2026';
  call.organization='Ayuntamiento de Arrigorriaga';call.location='Arrigorriaga';call.province='Bizkaia';
  call.category='Administración';call.group='A1';call.places=1;
  call.educationText='Grado universitario o equivalente (doctorado, licenciatura, ingeniería o arquitectura, o grado equivalente para acceso al empleo público).';
  call.acceptedQualifications=['grado'];
  call.language={name:'euskera',level:'C2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 4 (C2) preceptivo, acreditable mediante titulación o prueba del proceso.'];
  call.deadline='2026-08-07';call.status='En curso';call.syllabusUrl=BASES;call.topics=[];
  call.description='Una plaza funcionarial A1 de Técnico/a de Administración General de la Oficina Técnica, por concurso-oposición libre. Las bases se publicaron en el BOB 122/2026 e incluyen el temario en el anexo II. La página municipal indica solicitudes del 09/07/2026 al 07/08/2026; el BOE publica el plazo relativo de 20 días hábiles. La inscripción está cerrada y el ayuntamiento publicó resultados definitivos del primer ejercicio el 15/12/2026. Este conector cubre solo este proceso, no los demás expedientes del índice municipal ni vacantes actuales.';
  call.documents=[
    {title:'BOB 122/2026 · bases y temario (II-3480)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2026-14822 · anuncio de convocatoria',url:BOE,kind:'guia',checkedAt:now,sha256:boeHash},
    {title:'Resultados definitivos del primer ejercicio · 15/12/2026',url:RESULTS,kind:'guia',checkedAt:now,sha256:resultsHash},
  ];
  call.sourceHash=hash(basesHash+boeHash+resultsHash);
  return callSchema.parse(call);
}

export async function scrapeArrigorriagaTag2026(client:OfficialClient,now:string):Promise<Call[]>{
  const [page,folder,files,bases,boe,results]=await Promise.all([
    client.text(PAGE),client.text(FOLDER),client.text(FILES),
    pdfText(client,BASES),pdfText(client,BOE),pdfText(client,RESULTS),
  ]);
  return [parseArrigorriagaTag2026(page,folder,files,bases.text,bases.sha256,boe.text,boe.sha256,results.text,results.sha256,now)];
}
