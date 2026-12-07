import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='soraluze-care-2026';
export const PAGE='https://www.soraluze.eus/es/tramites/oferta-de-empleo-publico/dinamizador-a-del-ecosistema-comunitario-de-cuidados';
export const BASES=PAGE+'/oinarriak.pdf/@@download/file/Oinarriak.pdf';
export const RESULTS=PAGE+'/behin-betiko-emaitzak-sin.pdf/@@download/file/Behin-betiko%20emaitzak%20sin.pdf';
const BASES_HASH='37476285466f598e8a2dc5df033a7cdb0ba3b4f79ca3aacbc210ef6c9531e73a';
const RESULTS_HASH='a648ff50b1e5f5ceb1d4e04641e6a3e8506acfe4fdb32b5477ebd1f51d3959ee';

export function parseSoraluzeCare2026(page:string,basesText:string,basesHash:string,resultsText:string,resultsHash:string,now:string):Call{
  const bases=clean(basesText),results=clean(resultsText);
  if(!page.includes('2026LES001')||!page.includes('Oinarriak.pdf')||!page.includes('Behin-betiko emaitzak sin.pdf')
    ||basesHash!==BASES_HASH||resultsHash!==RESULTS_HASH
    ||!bases.includes('DINAMIZADOR/A DEL') ||!bases.includes('ECOSISTEMA COMUNITARIO DE CUIDADOS')
    ||!bases.includes('Grupo de clasificación: A2')
    ||!bases.includes('Trabajo Social,')||!bases.includes('Educación Social o Pedagogía')
    ||!bases.includes('Perfil Lingüístico 3 de euskera')
    ||!bases.includes('5 días hábiles contados a')
    ||!bases.includes('Fase de oposición: Entrevista')
    ||!results.includes('junio de 2026')
    ||!results.includes('resultados definitivos'))
    throw new Error('Soraluzeko 2026ko zaintzako dinamizatzailearen agiriak berrikusi behar dira');
  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'2026LES001');
  call.title='Dinamizador/a del ecosistema comunitario de cuidados · provisión interina 2026';
  call.organization='Ayuntamiento de Soraluze';
  call.location='Soraluze';call.province='Gipuzkoa';
  call.category='Servicios';call.group='A2';call.places=1;
  call.educationText='Título universitario de grado o diplomatura en Trabajo Social, Educación Social o Pedagogía.';
  call.acceptedQualifications=['trabajo-social','educacion-social'];
  call.requirements=[call.educationText,'Perfil lingüístico 3 de euskera o equivalente, preceptivo.'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Selección urgente para la provisión interina de un puesto A2 de dinamización del ecosistema comunitario de cuidados. Las bases prevén un nombramiento inicialmente de un año, prorrogable, y una bolsa para posibles vacantes futuras. Concurso de méritos y entrevista en euskera, sin temario de examen publicado. El plazo era de cinco días hábiles desde el anuncio de Lanbide, cuya fecha no se ha verificado; no se calcula un último día. El tribunal aprobó resultados definitivos el 23 de junio de 2026, por lo que la inscripción histórica está cerrada. Esta ficha cubre solo el expediente 2026LES001, no los demás procesos municipales ni las vacantes actuales.';
  call.documents=[
    {title:'Bases municipales · expediente 2026LES001',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
  ];
  call.sourceHash=hash(basesHash+resultsHash);
  return callSchema.parse(call);
}

export async function scrapeSoraluzeCare2026(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  const results=await pdfText(client,RESULTS);
  return [parseSoraluzeCare2026(page,bases.text,bases.sha256,results.text,results.sha256,now)];
}
