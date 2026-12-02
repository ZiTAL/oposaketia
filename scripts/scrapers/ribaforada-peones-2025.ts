import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='ribaforada-peones-2025';
export const BASES='https://www.ribaforada.es/wp-content/uploads/2025/01/Bases-convocatoria-seleccion-6-peones.pdf';
const BASES_HASH='62058cbb2b05fa7149e73c12f22cc6b5cf76bd3790654d7f0ae6214e768038af';

export function parseRibaforadaPeones2025(pdf:string,sha256:string,now:string):Call{
  const text=clean(pdf);
  if(sha256!==BASES_HASH
    ||!text.includes('20 de enero de 2025, se han aprobado las Bases de la convocatoria para la selección de cuatro peones')
    ||!text.includes('cuatro puestos de trabajo de peones, en régimen laboral temporal, en el Ayuntamiento de Ribaforada')
    ||!text.includes('hasta un máximo de cuatro')
    ||!text.includes('Estar desempleadas e inscritas como demandantes de empleo en la oficina de empleo de Tudela')
    ||!text.includes('Residir en Ribaforada')
    ||!text.includes('Tener carné de conducir clase B')
    ||!text.includes('hasta antes de las 14:00 del martes 5 de febrero de 2025')
    ||!text.includes('Anexo II: Temario')
    ||!text.includes('8.- Primeros auxilios o curas'))
    throw new Error('Ribaforadako 2025eko peoien oinarriak aldatu dira');

  const call=baseCall(SOURCE,BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2025-cuatro-peones');
  call.title='Peón/a de servicios múltiples · contratación temporal';
  call.organization='Ayuntamiento de Ribaforada';call.location='Ribaforada';call.province='Navarra';
  call.category='Servicios';call.places=4;
  call.requirements=['Desempleo e inscripción en la oficina de empleo de Tudela en las ocupaciones indicadas en las bases.','Residencia en Ribaforada.','Permiso de conducir B.'];
  call.educationText='Las bases no especifican una titulación mínima para este puesto.';
  call.deadline='2025-02-05';call.status='Cerrada';
  call.description='Concurso-oposición de 2025 para hasta cuatro contratos temporales y una lista de aspirantes. El título del PDF menciona seis peones, pero las bases aprobadas y su objeto fijan cuatro. La inscripción previa en el Servicio Navarro de Empleo terminaba el 24 de enero; el plazo de solicitud municipal terminó el 5 de febrero de 2025 a las 14:00. El carné fitosanitario se valora como mérito, no como requisito.';
  call.syllabusUrl=BASES;call.sourceHash=BASES_HASH;
  call.documents=[{title:'Bases firmadas y anexo II · 20/01/2025',url:BASES,kind:'bases',checkedAt:now,sha256:BASES_HASH}];
  return callSchema.parse(call);
}

export async function scrapeRibaforadaPeones2025(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseRibaforadaPeones2025(bases.text,bases.sha256,now)];
}
