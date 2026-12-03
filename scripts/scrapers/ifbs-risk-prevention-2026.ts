import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='ifbs-risk-prevention-2026';
export const BASES='https://www.araba.eus/botha/Boletines/2026/046/2026_046_01095_C.pdf';
export const BASES_SHA256='54dcf4380ebc92283bfd75d2a8e041c9b449cd47eb60e0e2197a25b5fcb68947';

export function parseIfbsRiskPrevention2026(text:string,sha256:string,now:string):Call{
  const content=clean(text);
  if(sha256!==BASES_SHA256
    ||!content.includes('2026-01095')
    ||!content.includes('miércoles, 22 de abril de 2026')
    ||!content.includes('INSTITUTO FORAL DE BIENESTAR SOCIAL')
    ||!content.includes('BASES DE LA CONVOCATORIA PARA LA CONSTITUCIÓN DE LA BOLSA CORRESPONDIENTE AL PUESTO DE TÉCNICO/A MEDIO/A PREVENCIÓN RIESGOS')
    ||!content.includes('El procedimiento de selección será a través del sistema de concurso.')
    ||!content.includes('grupo B (A2)')
    ||!content.includes('título que habilite para el desempeño de funciones superiores en prevención de riesgos laborales')
    ||!content.includes('master universitario en prevención de riesgos laborales')
    ||!content.includes('plazo de 10 días hábiles a partir del siguiente al de la publicación del anuncio de la convocatoria en el BOTHA'))
    throw new Error('IFBS 2026: bases de prevención de riesgos no identificadas');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'botha-2026-01095');
  call.title='Bolsa de técnico/a medio/a de prevención de riesgos laborales';
  call.organization='Instituto Foral de Bienestar Social';
  call.location='No especificada';call.province=null;
  call.category='Servicios';call.group='A2';call.places=null;
  call.educationText='Título habilitante para funciones superiores de prevención de riesgos laborales en ergonomía y psicosociología aplicada, higiene industrial y seguridad en el trabajo/industrial, o máster universitario en prevención de riesgos laborales.';
  call.requirements=[call.educationText];
  call.deadline=null;call.status='Cerrada';
  call.description='Bolsa para nombramientos temporales de personal funcionario interino mediante concurso de méritos. El BOTHA del 22/04/2026 fija 10 días hábiles desde el día siguiente para solicitar; no se calcula una fecha absoluta. El procedimiento sigue publicado en el apartado «en curso» del portal del IFBS, pero ese estado no significa que la inscripción siga abierta. Las bases no incluyen temario de examen ni cuantifican plazas de la bolsa.';
  call.sourceHash=sha256;
  call.documents=[{title:'BOTHA 2026/46/1095 · convocatoria y bases',url:BASES,kind:'bases',checkedAt:now,sha256}];
  return callSchema.parse(call);
}

export async function scrapeIfbsRiskPrevention2026(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseIfbsRiskPrevention2026(bases.text,bases.sha256,now)];
}
