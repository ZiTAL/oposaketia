import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='luzaide-cleaner-2022';
export const LUZAIDE_PROCESS='https://luzaide-valcarlos.net/es/actualidad-noticias/proceso-estabilizacion/';
export const LUZAIDE_BASES='https://luzaide-valcarlos.net/valcarlos/wp-content/uploads/2022/11/CONVOCATORIA-Y-BASES-CONCURSO-DE-MERITOS.pdf';

export function parseLuzaideProcess(html:string):string{
  const $=load(html);
  const links=new Set($('a[href]').toArray()
    .map(node=>new URL($(node).attr('href')!,LUZAIDE_PROCESS).href)
    .filter(url=>url===LUZAIDE_BASES));
  if(clean($('h1').first().text())!=='Proceso de estabilización'||links.size!==1)
    throw new Error('Luzaideko egonkortze-orria edo oinarrien esteka aldatu dira');
  return hash(html);
}

export function parseLuzaideCleaner2022(text:string,now:string,pageHash:string,pdfHash:string):Call{
  const normalized=clean(text);
  if(!normalized.includes('ENTIDAD LOCAL CONVOCANTE AYUNTAMIENTO DE LUZAIDE/VALCARLOS')
    ||!/LIMPIADOR\/A\s+E\s+50%\s+ESCOLARIDAD O\s+NO\s+SI\s+NO/.test(text)
    ||!normalized.includes('Laboral EDIFICIOS LIMPIADOR/A E 50% ESCOLARIDAD O NO SI NO Fijo MUNICIPALES EQUIVALENTE euskera')
    ||!normalized.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||!normalized.includes('https://luzaide-valcarlos.net/es/actualidad-noticias/proceso-estabilizacion/'))
    throw new Error('Luzaideko 2022ko garbitzaile-deialdia edo oinarriak aldatu dira');
  const call=baseCall(SOURCE,LUZAIDE_PROCESS,now,'Navarra');
  call.id=stableId(SOURCE,'2022-cleaner-stabilization');
  call.title='Limpiador/a de edificios municipales';
  call.organization='Ayuntamiento de Luzaide / Valcarlos';
  call.location='Luzaide / Valcarlos';call.province='Navarra';
  call.category='Servicios';call.group='E';call.places=1;
  call.educationText='Certificado de escolaridad o equivalente.';
  call.acceptedQualifications=[];
  call.language=null;call.languageStatus='known';
  call.requirements=[call.educationText];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso de méritos de estabilización para una plaza laboral fija al 50 % de jornada. El euskera figura como mérito, no como requisito. Las bases fijan 15 días naturales desde el día siguiente a la publicación en el BON; el plazo histórico está cerrado y no se calcula una fecha final absoluta. No hay temario de examen.';
  call.sourceHash=hash(pageHash+pdfHash);
  call.documents=[{title:'Convocatoria y bases · concurso de méritos (2022)',url:LUZAIDE_BASES,kind:'bases',checkedAt:now,sha256:pdfHash}];
  return callSchema.parse(call);
}

export async function scrapeLuzaideCleaner2022(client:OfficialClient,now:string):Promise<Call[]>{
  const pageHash=parseLuzaideProcess(await client.text(LUZAIDE_PROCESS));
  const pdf=await pdfText(client,LUZAIDE_BASES);
  return [parseLuzaideCleaner2022(pdf.text,now,pageHash,pdf.sha256)];
}
