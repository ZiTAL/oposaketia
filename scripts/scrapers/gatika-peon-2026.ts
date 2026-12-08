import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='gatika-peon-2026';
export const PAGE='https://www.gatika.eus/es-ES/Noticias/Paginas/20260218-bases-reguladoras-que-regiran-las-pruebas-selectivas-para-la-provision-mediante-el-sistema-de-concurso-oposicion.aspx';
export const BASES='https://www.gatika.eus/es-ES/Noticias/Documents/2026/20260218-convocatoria-provision-peon-especialista.pdf';
const BASES_HASH='25d5f887d6436dbb93963c8486df7d934a2013c494ff9febb3852d29f3ed81c5';

export function parseGatikaPeon2026(html:string,text:string,sha256:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(text);
  if(!linked||!page.includes('Ayuntamiento de Gatika')||!page.includes('18/02/2026')
    ||!page.includes('una plaza de Peón Especialista')
    ||sha256!==BASES_HASH||!bases.includes('BOB-2026a031-(II-701)')
    ||!bases.includes('Ayuntamiento de Gatika')||!bases.includes('una plaza de personal laboral fijo')
    ||!bases.includes('certificado de escolaridad, o equivalente')
    ||!bases.includes('permiso de conducción B o equivalente')
    ||!bases.includes('TEMARIO COMÚN'))
    throw new Error('Gatikako 2026ko peoi-deialdia berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'peon-especialista-2026');
  call.title='Peón Especialista';
  call.organization='Ayuntamiento de Gatika';call.location='Gatika';call.province='Bizkaia';
  call.category='Servicios';call.group='AP';call.places=1;
  call.educationText='Certificado de escolaridad o equivalente.';call.acceptedQualifications=[];
  call.language={name:'euskera',level:'B1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 1 de euskera preceptivo, acreditable mediante prueba.','Permiso de conducción B o equivalente.'];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;
  call.description='Una plaza laboral fija del grupo E por turno libre y concurso-oposición. Las bases del BOB 31/2026 incluyen un temario común de 11 temas y prevén constituir una bolsa con quienes aprueben la oposición; no se confirma su vigencia actual. BOE-A-2026-4574, publicado el 27/02/2026, abre veinte días hábiles desde el día siguiente; no se calcula el último día absoluto. Proceso histórico con inscripción cerrada; no cubre otras convocatorias municipales ni vacantes actuales.';
  call.documents=[{title:'BOB 31/2026 · convocatoria, bases y temario (II-701)',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(sha256);
  return callSchema.parse(call);
}

export async function scrapeGatikaPeon2026(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseGatikaPeon2026(html,bases.text,bases.sha256,now)];
}
