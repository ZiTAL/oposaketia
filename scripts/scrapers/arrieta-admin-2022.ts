import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='arrieta-admin-2022';
export const ARRIETA_PAGE='https://www.euskadi.eus/gobierno-vasco/contenidos/empleo_publico/arrieta_aux_adminis/es_def/index.shtml';
export const ARRIETA_BASES='https://www.euskadi.eus/contenidos/empleo_publico/arrieta_aux_adminis/es_def/adjuntos/Bases_Arrieta_Aux_Adminis.pdf';
const BASES_SHA256='0d0715a8a31c3d22881b348b03fe6367f39392160da05e2d478e34c1f98de6c6';

export function parseArrietaAdmin2022(pageHtml:string,basesText:string,basesHash:string,now:string):Call{
  const $=load(pageHtml);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,ARRIETA_PAGE).href===ARRIETA_BASES);
  const bases=clean(basesText);
  if(!linked||!page.includes('Ayuntamiento de Arrieta')||!page.includes('Auxiliar Administrativo/a')
    ||!page.includes('14/11/2022')||!page.includes('13/12/2022')
    ||basesHash!==BASES_SHA256||!bases.includes('BOB-2022a202-(II-4550)')
    ||!bases.includes('Ayuntamiento de Arrieta')
    ||!bases.includes('CONCURSO-OPOSICIÓN LIBRE PARA PROVISIÓN')
    ||!bases.includes('DE UNA PLAZA DE AUXILIAR ADMINISTRATIVO/A')
    ||!bases.includes('Graduado/a en Educación Secundaria Obligatoria')
    ||!bases.includes('perfil lingüístico preceptivo exigido para el puesto: PL 2 (B 2)')
    ||!bases.includes('plazo de 20 días hábiles')
    ||!bases.includes('ANEXO I TEMARIO'))
    throw new Error('Arrietako 2022ko administrari laguntzailearen oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,ARRIETA_PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'auxiliar-administrativo-2022');
  call.title='Auxiliar Administrativo/a · concurso-oposición 2022';
  call.organization='Ayuntamiento de Arrieta';call.location='Arrieta';call.province='Bizkaia';
  call.category='Administración';call.group='C2';call.places=1;
  call.educationText='Graduado/a en ESO, Graduado/a en Educación Secundaria, Graduado/a Escolar, Bachiller Elemental o FP Básica.';
  call.acceptedQualifications=['eso'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 2 (B2) preceptivo, acreditable mediante prueba del IVAP.'];
  call.deadline='2022-12-13';call.status='Cerrada';
  call.syllabusUrl=ARRIETA_BASES;call.topics=[];
  call.description='Una plaza funcionarial de carrera C2 por concurso-oposición libre, con constitución prevista de una bolsa de trabajo. El BOB 202/2022 publica las bases y el temario en el anexo I; fija un plazo relativo de 20 días hábiles. La ficha oficial de Euskadi indica solicitudes del 14/11/2022 al 13/12/2022. Proceso histórico cerrado; no acredita vacantes actuales ni la vigencia de la bolsa. La antigua página municipal de empleo devuelve HTTP 404; esta fuente cubre solo este proceso.';
  call.documents=[{title:'BOB 202/2022 · convocatoria, bases y temario (II-4550)',url:ARRIETA_BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeArrietaAdmin2022(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(ARRIETA_PAGE);
  const bases=await pdfText(client,ARRIETA_BASES);
  return [parseArrietaAdmin2022(page,bases.text,bases.sha256,now)];
}
