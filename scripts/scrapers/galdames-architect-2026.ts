import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='galdames-architect-2026';
export const PAGE='https://www.galdames.org/es-ES/Ayuntamiento/Perfil-Contratante/Paginas/concurso-oposicion-arquitecto-superior.aspx';
export const IVAP='https://www.ivap.euskadi.eus/empleo_publico/ayuntamiento-de-galdames-arquitectoa-superior-a-media-jornada/webivap00-a3lanesk/es/';
export const BASES='https://www.galdames.org/es-ES/Ayuntamiento/Perfil-Contratante/concursooposicionarquitectotecnico/01-bases-convocatoria-cas.pdf';
export const NOTICE='https://www.galdames.org/es-ES/Ayuntamiento/Perfil-Contratante/concursooposicionarquitectotecnico/02-lista-admitidos-tribunal-calificador-primer-ejercicio-cas.pdf';
const BASES_SHA256='712f532c0f6fbc8e8df84692d7a4ec4f1dec4904e417e20088f2f00ca9613ee6';
const NOTICE_SHA256='869e1d6cf1d25576d56e986449ea883a193b09e64d51afbb57ada534425eb44b';

export function parseGaldamesArchitect2026(pageHtml:string,ivapHtml:string,basesText:string,basesHash:string,noticeText:string,noticeHash:string,now:string):Call {
  const $=load(pageHtml);
  const page=clean($('#CenterZone').text());
  const links=new Set($('#CenterZone a[href]').toArray().map(element=>new URL($(element).attr('href')!,PAGE).href));
  const ivap=clean(load(ivapHtml)('body').text());
  const bases=clean(basesText),notice=clean(noticeText);
  if(!page.includes('Concurso-oposición - 1 plaza de Arquitecto/a Superior')
    ||!links.has(BASES)||!links.has(NOTICE)
    ||!ivap.includes('Ayuntamiento de Galdames')||!ivap.includes('24/04/2026')||!ivap.includes('22/05/2026')
    ||basesHash!==BASES_SHA256||!bases.includes('BOB-2026a063-(II-1574)')
    ||!bases.includes('Arquitecto Superior a media jornada, reservada a personal funcionario')
    ||!bases.includes('grado o licenciatura en arquitectura y el título habilitante')
    ||!bases.includes('perfil lingüístico 4 (actual nivel C2), con carácter no preceptivo')
    ||!bases.includes('ANEXO I')||!bases.includes('TEMARIO')
    ||noticeHash!==NOTICE_SHA256||!notice.includes('BOB-2026a226-(II-6076)')
    ||!notice.includes('21 de enero de 2027'))
    throw new Error('Galdames architect call or official documents changed');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'arquitecto-superior-2026');
  call.title='Arquitecto/a Superior · 2026';
  call.organization='Ayuntamiento de Galdames';call.location='Galdames';call.province='Bizkaia';
  call.category='Servicios';call.group='A1';call.places=1;call.status='Cerrada';
  call.educationText='Grado o licenciatura en Arquitectura y título habilitante para ejercer la profesión regulada de arquitecto/a.';
  call.acceptedQualifications=['arquitectura'];
  call.language=null;call.languageStatus='unknown';
  call.requirements=[call.educationText];
  call.deadline='2026-05-22';call.syllabusUrl=BASES;
  call.description='Una plaza funcionarial A1 de arquitecto/a superior a media jornada por concurso-oposición. Las bases municipales reproducen el BOB 63/2026 y contienen el temario en el anexo I. El perfil lingüístico 4 (C2) no es preceptivo. IVAP indica solicitudes del 24/04/2026 al 22/05/2026; el BOB 226/2026 publicó la lista definitiva y señaló el primer ejercicio para el 21/01/2027. La inscripción está cerrada. Esta fuente sólo cubre este proceso histórico, no otros procesos municipales ni vacantes actuales.';
  call.documents=[
    {title:'BOB 63/2026 · bases y temario (II-1574)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOB 226/2026 · lista definitiva y primer ejercicio (II-6076)',url:NOTICE,kind:'calendario',checkedAt:now,sha256:noticeHash}
  ];
  call.sourceHash=hash(basesHash+noticeHash);
  return callSchema.parse(call);
}

export async function scrapeGaldamesArchitect2026(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(PAGE);
  const ivap=await client.text(IVAP);
  const bases=await pdfText(client,BASES);
  const notice=await pdfText(client,NOTICE);
  return [parseGaldamesArchitect2026(page,ivap,bases.text,bases.sha256,notice.text,notice.sha256,now)];
}
