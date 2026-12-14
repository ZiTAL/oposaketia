import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='ubide-admin-pool-2016';
export const PAGE='https://www.ubide.eus/es-ES/Ayuntamiento/Trabajo/Paginas/20160726_Bolsadetrabajoparaadministrativo.aspx';
export const BASES='https://www.ubide.eus/es-ES/Ayuntamiento/Trabajo/Bolsa%20de%20trabajo%20para%20administrativo/04_ADMINISTRARI_bases.pdf';
const BASES_SHA256='c3a9a0fbe26720eadef971f2d373ac1288ea9ad9a83c1076c4a90e3026cf75e7';

export function parseUbideAdminPool2016(html:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>
    new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(basesText);
  if(!linked||!page.includes('Bolsa de trabajo para administrativo - 2016')
    ||basesHash!==BASES_SHA256
    ||!bases.includes('49, de 22 de julio de 2016')
    ||!bases.includes('Ayuntamiento de Ubide')
    ||!bases.includes('bolsa de trabajo de administrativo')
    ||!bases.includes('Subgrupo C-1')
    ||!bases.includes('PL2 preceptivo')
    ||!bases.includes('Título de Bachiller o Formación')
    ||!bases.includes('IT-Txar')
    ||!bases.includes('TEMARIO'))
    throw new Error('Ubideko 2016ko administrari lan-poltsaren oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'administrativo-pool-2016');
  call.title='Bolsa de trabajo de administrativo · 2016';
  call.organization='Ayuntamiento de Ubide';call.location='Ubide';call.province='Bizkaia';
  call.category='Administración';call.group='C1';call.places=null;
  call.educationText='Título de Bachiller, Formación Profesional de Segundo Grado o equivalente.';
  call.acceptedQualifications=['bachiller','fp-superior'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 2 preceptivo.','IT Txartela Word básico y Excel básico.'];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;
  call.description='Bolsa de trabajo municipal de administrativo C1 por concurso-oposición libre. Las bases municipales del 22/07/2016 incluyen temario. Las versiones en euskera y castellano discrepan sobre la duración del plazo de solicitud; no se fija una fecha final. Proceso histórico cerrado; no acredita la vigencia de la bolsa ni vacantes actuales. Esta fuente cubre sólo esta convocatoria.';
  call.documents=[{title:'Bases municipales de la bolsa de administrativo (2016)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeUbideAdminPool2016(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseUbideAdminPool2016(page,bases.text,bases.sha256,now)];
}
