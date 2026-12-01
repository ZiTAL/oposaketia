import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

export const HUARTE_PAGE='https://huarte.es/noticias/convocatoria-concurso-oposicion-de-dos-plazas-de-conserje/';
export const HUARTE_BASES='https://bon.navarra.es/es/anuncio/-/texto/2026/221/33';
export const HUARTE_LIST='https://huarte.es/download/516/empleo-publico/26969/lista-provisional-de-admitidos-y-excluidos-conserje.pdf';

export function parseHuarteConserje2026(page:string,bases:string,listText:string,listHash:string,now:string):Call{
  const $=load(page);
  const links=new Set($('a[href]').toArray().map(node=>new URL($(node).attr('href')!,HUARTE_PAGE).href));
  if(!clean($('h1').first().text()).includes('Convocatoria concurso-oposición de dos plazas de conserje')
    ||!links.has(HUARTE_BASES)||!links.has(HUARTE_LIST))
    throw new Error('Huarteko atezainen udal-fitxa edo dokumentu-estekak aldatu dira');

  const bon=load(bases),issuer=clean(bon('p.a-denominacion').first().text());
  const title=clean(bon('p.a-titulo').first().text());
  const text=clean(bon('body').text());
  for(const fragment of [
    'dos plazas (números 40.16, en régimen funcionarial y 90.03, en régimen laboral',
    '1 plaza en turno libre.',
    '1 plaza en turno de promoción.',
    'nivel D',
    'Graduado Escolar, Formación Profesional de primer grado o equivalente',
    'euskera de 2.º perfil lingüístico',
    'veinte días naturales contados a partir del siguiente al de la publicación',
    'ANEXO II.–TEMARIO',
  ])if(!text.includes(fragment))throw new Error(`Huarteko BONeko oinarriak aldatu dira (${fragment})`);
  if(issuer!=='HUARTE'||!title.startsWith('Concurso-oposición de dos plazas de conserje'))
    throw new Error('Huarteko BONeko deitzailea edo izenburua aldatu da');
  const list=clean(listText);
  if(!list.includes('2026-1517')||!list.includes('vencía el 25 de noviembre de 2026')
    ||!list.includes('lista provisional de admitidos y excluidos'))
    throw new Error('Huarteko behin-behineko zerrendaren ebazpena aldatu da');

  const call=baseCall('huarte-conserje-2026',HUARTE_PAGE,now,'Navarra');
  call.id=stableId('huarte-conserje-2026','2026-221-33-conserje');
  call.title='Conserje · servicios múltiples';
  call.organization='Ayuntamiento de Huarte';call.location='Huarte';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=2;
  call.educationText='Graduado Escolar, Formación Profesional de primer grado o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.language=null;call.languageStatus='unknown';
  call.requirements=[call.educationText,'Euskera: 2.º perfil lingüístico municipal, acreditable mediante prueba.','Certificado negativo de delitos de naturaleza sexual.'];
  call.deadline='2026-11-25';call.status='Cerrada';
  call.description='Concurso-oposición de dos plazas de conserjería: una de turno libre y una de promoción. Las bases y el temario están en el BON 221/2026. La resolución municipal 2026-1517 confirma que el plazo de solicitudes venció el 25/11/2026 y publica la lista provisional. No se convierte el perfil lingüístico municipal en un nivel MCER sin equivalencia explícita en las bases.';
  call.topics=[];call.syllabusUrl=HUARTE_BASES;
  call.sourceHash=hash(page+bases+listHash);
  call.documents=[{title:'BON 2026/221/33 · bases y temario',url:HUARTE_BASES,kind:'bases',checkedAt:now,sha256:hash(bases)}];
  return callSchema.parse(call);
}

export async function scrapeHuarteConserje2026(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(HUARTE_PAGE);
  const bases=await client.text(HUARTE_BASES);
  const list=await pdfText(client,HUARTE_LIST);
  return [parseHuarteConserje2026(page,bases,list.text,list.sha256,now)];
}
