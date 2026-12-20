import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='arce-admin-2026';
export const PAGE='https://valledearce.com/convocatoria-para-lista-de-administrativo-mediante-concurso-oposicion/';
export const BASES='https://valledearce.com/wp-content/uploads/2026/12/CONVOCATORIA-PARA-LA-CONSTITUCION-DE-UNA-LISTA-DE-ASPIRANTES-Y-LA-CONTRATACION-TEMPORAL_OFICIAL-ADMINISTRATIVO-A_2026.pdf';
export const APPLICATION='https://valledearce.com/wp-content/uploads/2026/12/ANEXO-I_OFICIAL-ADMINISTRATIVO-A_ARCE.pdf';
const BASES_SHA256='ec8f43302f41f3e475ee7a8ad5eccefe940efc12b7cf3ec5712c8043f944a46d';
const APPLICATION_SHA256='7b528bb45d3b50548bad43f64b23a6b43636c66682ec5183161e6fcbde969b42';

export function parseArceAdmin2026(pageHtml:string,basesText:string,basesHash:string,applicationText:string,applicationHash:string,now:string):Call {
  const $=load(pageHtml);
  const links=new Set($('a[href]').toArray().map(node=>new URL($(node).attr('href')!,PAGE).href));
  const page=clean($('body').text());
  const bases=clean(basesText),application=clean(applicationText);
  if(!page.includes('Convocatoria para lista de administrativo mediante concurso oposición')
    ||!page.includes('01/12/2026')||!links.has(BASES)||!links.has(APPLICATION)
    ||basesHash!==BASES_SHA256||applicationHash!==APPLICATION_SHA256
    ||!bases.includes('CONVOCATORIA PARA LA CONSTITUCIÓN DE UNA LISTA DE')
    ||!bases.includes('entidad empleadora al Ayuntamiento del Valle de Arce-Artzibar')
    ||!bases.includes('provisión temporal, mediante contratación en régimen administrativo, de la plaza vacante de Oficial Administrativo/a')
    ||!bases.includes('Bachiller, Formación Profesional de segundo grado')
    ||!bases.includes('conocimiento de euskera correspondiente al nivel B2')
    ||!bases.includes('ANEXO II. TEMARIO')||!bases.includes('Tema 14. Decreto Foral 234/2015')
    ||!application.includes('ANEXO I. MODELO DE SOLICITUD')
    ||!application.includes('Oficial Administrativo/a del Ayuntamiento del Valle de Arce-Artzibar'))
    throw new Error('Arce/Artziko 2026ko administrari-deialdia edo udal-agiriak aldatu dira');

  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'oficial-administrativo-2026');
  call.title='Oficial administrativo/a · contratación temporal y lista 2026';
  call.organization='Ayuntamiento del Valle de Arce-Artzibar';
  call.location='Arce-Artzibar, Lónguida-Longida y Oroz-Betelu';call.province='Navarra';
  call.category='Administración';call.group='C';call.places=1;
  call.educationText='Bachiller, Formación Profesional de segundo grado o titulación equivalente.';
  call.acceptedQualifications=['bachiller','fp-superior'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Euskera B2 acreditado mediante título o certificado oficial.'];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;
  call.description='Concurso-oposición para cubrir temporalmente una plaza municipal vacante y constituir una lista de sustituciones. La persona contratada trabajará en tres ayuntamientos, con Arce-Artzibar como empleador. Las bases incluyen 14 temas en el anexo II. La página municipal se publicó el 01/12/2026 y ya existe lista provisional; el plazo de solicitud está cerrado. No se fija fecha final absoluta porque la regla de catorce días naturales de las bases y la fecha 11/12/2026 de la oferta del Servicio Navarro de Empleo no coinciden. Sólo se cubre este proceso, no otros anuncios municipales ni la vigencia futura de la lista.';
  call.documents=[
    {title:'Bases municipales de 2026 y anexo II · temario',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'Anexo I · modelo de solicitud',url:APPLICATION,kind:'guia',checkedAt:now,sha256:applicationHash}
  ];
  call.sourceHash=hash(basesHash+applicationHash);
  return callSchema.parse(call);
}

export async function scrapeArceAdmin2026(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  const application=await pdfText(client,APPLICATION);
  return [parseArceAdmin2026(page,bases.text,bases.sha256,application.text,application.sha256,now)];
}
