import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='munitibar-library-2022';
export const PAGE='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/munitibar_aux_biblioteca/es_def/index.shtml';
export const BASES='https://www.ivap.euskadi.eus/contenidos/empleo_publico/munitibar_aux_biblioteca/es_def/adjuntos/MUNITIBAR_BASESII-5434_cas.pdf';
const BASES_HASH='bcce0cf23c2816293ff4588c7fa68b92ae098f680a566b63b77dda429e84eef3';

export function parseMunitibarLibrary2022(pageHtml:string,basesText:string,basesHash:string,now:string):Call{
  const page=clean(load(pageHtml)('body').text());
  const linked=load(pageHtml)('a[href]').toArray().some(element=>new URL(load(pageHtml)(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(basesText);
  if(!linked||!page.includes('Auxiliar de Biblioteca')||!page.includes('AYUNTAMIENTO DE MUNITIBAR')
    ||!page.includes('17/05/2023 - 13/06/2023')
    ||basesHash!==BASES_HASH||!bases.includes('BOB-2022h248-(II-5434)')
    ||!bases.includes('Ayuntamiento de Munitibar-Arbatzegi Gerrikaitz')
    ||!bases.includes('Se convocan 1 plaza de auxiliar administrativo')
    ||!bases.includes('biblioteca/liburutegiko')
    ||!bases.includes('Personal laboral/ lan-kontratuko langilea')
    ||!bases.includes('titulación de Graduado/a en Educación')
    ||!bases.includes('Secundaria Obligatoria o equivalente.')
    ||!bases.includes('El sistema de selección será el de concurso'))
    throw new Error('Munitibarko 2022ko liburutegiko laguntzailearen oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'auxiliar-biblioteca-estabilizacion-2022');
  call.title='Auxiliar de Biblioteca · estabilización 2022';
  call.organization='Ayuntamiento de Munitibar-Arbatzegi Gerrikaitz';
  call.location='Munitibar-Arbatzegi Gerrikaitz';call.province='Bizkaia';
  call.category='Administración';call.group='C2';call.places=1;
  call.educationText='Graduado/a en Educación Secundaria Obligatoria o equivalente.';
  call.acceptedQualifications=['eso'];
  call.requirements=[call.educationText,'Perfil lingüístico 2 de euskera para la adjudicación de puestos con fecha de preceptividad vencida.'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.deadline='2023-06-13';call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Convocatoria histórica de estabilización de una plaza C2 de personal laboral con funciones de auxiliar de biblioteca, dedicación del 62,5 %, mediante concurso de méritos en turno libre. Las bases exigen ESO o equivalente. El PL2 es requisito de los puestos cuya fecha de preceptividad haya vencido; el documento no identifica aquí una fecha concreta. La ficha del IVAP indica un plazo de 17/05/2023 a 13/06/2023; no se calcula un cierre adicional desde las bases. La prueba de euskera puede ser obligatoria para puestos con PL2 preceptivo, pero no hay temario de examen. Esta ficha solo cubre esta convocatoria histórica, no las demás selecciones municipales ni vacantes actuales.';
  call.documents=[{title:'BOB 248/2022 · bases generales y específicas de estabilización (II-5434)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeMunitibarLibrary2022(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseMunitibarLibrary2022(page,bases.text,bases.sha256,now)];
}
