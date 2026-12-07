import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='tolosa-librarian-2026';
export const PAGE='https://udala.tolosa.eus/eu/udal-administrazioa/lan-eskaintza/liburuzaina';
export const BASES='https://udala.tolosa.eus/sites/default/files/01%20Oinarriak-2.pdf';
const BASES_HASH='7ea81c4d761393d6647ad190e7f55b976a905a0317ee0e24e4217054ae64c3b6';

export function parseTolosaLibrarian2026(page:string,basesText:string,basesHash:string,now:string):Call{
  const bases=clean(basesText);
  if(!page.includes('Liburuzaina')||!page.includes('01%20Oinarriak-2.pdf')
    ||basesHash!==BASES_HASH
    ||!bases.includes('2026PDLP0009')
    ||!bases.includes('plaza de Bibliotecario/a del Ayuntamiento de Tolosa')
    ||!bases.includes('Grupo de clasificación: A2')
    ||!bases.includes('Diplomatura en Biblioteconomía')
    ||!bases.includes('grado en información y documentación')
    ||!bases.includes('candidatos con nivel C2 C2, se admitirán')
    ||!bases.includes('5 días hábiles a contar desde')
    ||!bases.includes('Esta prueba tendrá carácter obligatorio y'))
    throw new Error('Tolosa: revisar la convocatoria municipal de bibliotecario/a 2026');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'2026PDLP0009');
  call.title='Bibliotecario/a a media jornada · proceso 2026PDLP0009';
  call.organization='Ayuntamiento de Tolosa';
  call.location='Tolosa';call.province='Gipuzkoa';
  call.category='Servicios';call.group='A2';call.places=1;
  call.educationText='Diplomatura en Biblioteconomía, licenciatura en Documentación e Información, grado en Información y Documentación, grado en Información y Contenidos Digitales o equivalente.';
  call.requirements=[call.educationText,'Perfil de euskera C2 (nivel 4); si no hay candidaturas con C2, se admiten candidaturas con C1.'];
  call.language={name:'euskera',level:'C2'};call.languageStatus='known';
  call.deadline=null;call.status='Pendiente de confirmar';call.syllabusUrl=null;call.topics=[];
  call.description='Convocatoria municipal para cubrir una plaza de bibliotecario/a funcionario/a a media jornada, mediante selección de personas preseleccionadas por Lanbide. Las bases prevén una prueba obligatoria y eliminatoria sobre las funciones del puesto, sin temario enumerado. El plazo en Lanbide es de cinco días hábiles desde la publicación del anuncio; no se ha verificado esa fecha ni el último día absoluto. La página municipal indica «Deialdia zabalik», pero sin fecha de cierre verificable el estado de inscripción queda pendiente de confirmar. Esta ficha cubre solo el expediente 2026PDLP0009, no los demás procesos municipales.';
  call.documents=[{title:'Ayuntamiento de Tolosa · bases 2026PDLP0009',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeTolosaLibrarian2026(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseTolosaLibrarian2026(page,bases.text,bases.sha256,now)];
}
