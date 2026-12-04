import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='elciego-monitors-2025';
export const BASES='https://www.elciego.es/sites/default/files/bases_de_seleccion_monitores_rincones_de_juego.pdf';
const BASES_HASH='ff4e195485bed3f70039d0e9e9946b55b2551137ac474982cd70ceee9d319539';

export function parseElciegoMonitors2025(text:string,sha256:string,now:string):Call{
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('BASES PARA LA CONVOCATORIA DE CONTRATACIÓN DE PERSONAL')
    ||!content.includes('MONITORES/AS DE LOS UDALEKUS O RINCONES DE JUEGO')
    ||!content.includes('Las plazas ofertadas se estiman sean 2 ó 3')
    ||!content.includes('Monitor de ocio y tiempo libre')
    ||!content.includes('Dos primeros cursos de Magisterio')
    ||!content.includes('VALORACIÓN DE PROYECTOS')
    ||!content.includes('El plazo para la presentación de solicitudes finaliza el día 13 de junio de 2025')
    ||!content.includes('Se formará una Bolsa de empleo'))
    throw new Error('Elciegoko 2025eko udalekuetako monitoreen oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'udaleku-monitors-2025');
  call.title='Monitor/a de udalekus o rincones de juego · verano 2025';
  call.organization='Ayuntamiento de Elciego';
  call.location='Elciego';call.province='Araba / Álava';
  call.category='Educación';call.places=null;
  call.educationText='Título de monitor de ocio y tiempo libre, dos primeros cursos de Magisterio, Pedagogía o Técnico Superior de Educación Infantil, o titulación equivalente.';
  call.acceptedQualifications=[];
  call.requirements=['Una de las titulaciones indicadas en las bases: monitor de ocio y tiempo libre; dos primeros cursos de Magisterio, Pedagogía o Técnico Superior de Educación Infantil; o equivalente.'];
  call.language=null;call.languageStatus='known';
  call.deadline='2025-06-13';call.status='Cerrada';
  call.description='Contratación temporal para los udalekus del 23 de junio al 14 de agosto de 2025. Las bases estiman dos o tres contrataciones según participantes, sin fijar una cifra definitiva. La selección valora currículo y proyecto de actividades, con exposición oral; el euskera B1, B2 o C1 puntúa como mérito. El plazo terminó el 13 de junio de 2025 a las 14:00. Se prevé una bolsa de empleo. No hay temario de examen. Esta fuente cubre solo la convocatoria histórica, no otros procesos municipales ni vacantes actuales.';
  call.documents=[{title:'Ayuntamiento de Elciego · convocatoria y bases de monitores/as 2025',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(text);
  return callSchema.parse(call);
}

export async function scrapeElciegoMonitors2025(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseElciegoMonitors2025(bases.text,bases.sha256,now)];
}
