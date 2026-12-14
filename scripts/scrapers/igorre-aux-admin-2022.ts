import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='igorre-aux-admin-2022';
export const PAGE='https://www.euskadi.eus/empleo_publico/auxiliar-administrativo-multiservicio/web01-sedeopec/es/';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/igorre_aux_administ_multiservi/es_def/adjuntos/IGORRE_BasesII-6139_cas.pdf';
const BASES_HASH='6027fa575916818b8706d7145a2d40516fccec2b4006baddfe4777cad7ab6994';

export function parseIgorreAuxAdmin2022(html:string,text:string,sha256:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(text);
  if(!linked||!page.includes('AYUNTAMIENTO DE IGORRE')
    ||!page.includes('Auxiliar Administrativo Multiservicio')
    ||!page.includes('17/05/2023')||!page.includes('13/06/2023')
    ||sha256!==BASES_HASH||!bases.includes('BOB-2022f248-(II-6139)')
    ||!bases.includes('Se convoca 1 plaza de la subescala Auxiliar de la')
    ||!bases.includes('Escala de Administración General, por el turno')
    ||!bases.includes('MULTISERVICIO')
    ||!bases.includes('Fecha precep.: 2008‐07‐21')
    ||!bases.includes('graduado en Educación Secundaria Obligatoria o Ciclo Formativo de Formación Profesional Básica, o equivalente')
    ||!bases.includes('El sistema de selección será el de concurso')
    ||!bases.includes('BAREMOS DE MÉRITOS'))
    throw new Error('Igorreko 2022ko administrari laguntzailearen deialdia berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'auxiliar-administrativo-multiservicio-2022');
  call.title='Auxiliar Administrativo Multiservicio · estabilización 2022';
  call.organization='Ayuntamiento de Igorre';call.location='Igorre';call.province='Bizkaia';
  call.category='Administración';call.group='C2';call.places=1;
  call.educationText='Graduado en Educación Secundaria Obligatoria, Ciclo Formativo de Formación Profesional Básica o equivalente.';
  call.acceptedQualifications=['eso'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 3 de euskera preceptivo para la adjudicación del puesto.'];
  call.deadline='2023-06-13';call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Convocatoria histórica de estabilización de una plaza funcionarial C2 de Auxiliar Administrativo Multiservicio, por turno libre y concurso de méritos. Las bases del BOB 248/2022 exigen ESO, Formación Profesional Básica o equivalente y asignan al puesto PL3 con fecha de preceptividad 2008-07-21. El anexo I es un baremo de méritos, no un temario. La ficha de Euskadi indica solicitudes del 17/05/2023 al 13/06/2023. No acredita vacantes actuales ni cubre otras convocatorias de Igorre.';
  call.documents=[{title:'BOB 248/2022 · bases generales y específicas de estabilización (II-6139)',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(sha256);
  return callSchema.parse(call);
}

export async function scrapeIgorreAuxAdmin2022(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseIgorreAuxAdmin2022(html,bases.text,bases.sha256,now)];
}
