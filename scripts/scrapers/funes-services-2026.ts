import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

export const FUNES_PAGE='https://www.villadefunes.com/portal/seccion.aspx?N=680';
export const FUNES_BASES='https://www.villadefunes.com/docs/ACTUALIDAD/20260914_Resolucion_RESOLUCION_2026-0957_RA_APROBANDO_CONVOCATORIA_(2).pdf';
export const FUNES_BON='https://bon.navarra.es/es/anuncio/-/texto/2026/195/19';

export function parseFunesServices(page:string,pdf:string,pdfHash:string,bon:string,now:string):Call{
  const municipal=load(page),bulletin=load(bon);
  const items=bulletin('p[class^="foral-"]').toArray().map(node=>clean(bulletin(node).text()));
  const text=items.join(' '),start=items.indexOf('ANEXO II.–TEMARIO');
  const syllabus=start<0?[]:items.slice(start+1);
  const administrative=syllabus.filter(item=>/^Tema [1-5][.\s–-]/.test(item));
  const professional=syllabus.filter(item=>/^(?:[1-9]|1[0-4])[.\s–-]/.test(item));
  const linked=municipal('a[href]').toArray().some(node=>{
    const raw=municipal(node).attr('href');
    return raw && new URL(raw,FUNES_PAGE).href===FUNES_BASES;
  });
  if(!linked||clean(municipal('body').text()).indexOf('CONVOCATORIA 2 PLAZAS EMPLEADO SERVICIOS MULTIPLES')<0
    ||clean(bulletin('p.a-denominacion').first().text())!=='FUNES'
    ||!clean(bulletin('h2').first().text()).includes('BOLETÍN Nº 195 - 1 de octubre de 2026')
    ||!text.includes('Resolución número 957, de fecha 14 de septiembre de 2026')
    ||!text.includes('dos plazas en turno libre, a jornada completa, números 3-05 y 3-13')
    ||!text.includes('Título de Educación Secundaria Obligatoria (ESO) o título de Graduado Escolar o Título declarado equivalente')
    ||!text.includes('permiso de conducir en vigor, clase B')
    ||!text.includes('treinta días hábiles contados a partir del siguiente al de la publicación')
    ||!pdf.includes('Número: 2026-0957 Fecha: 14/09/2026')
    ||!pdf.includes('ANEXO II.–TEMARIO')
    ||administrative.length!==5||professional.length!==14
    ||!professional[13].includes('Seguridad vial'))
    throw new Error('Funesko 2026ko zerbitzu anitzeko oinarriak aldatu dira');

  const call=baseCall('funes-services-2026',FUNES_BON,now,'Navarra');
  call.id=stableId('funes-services-2026','resolucion-957-2026');
  call.title='Empleado/a de servicios múltiples';call.organization='Ayuntamiento de Funes';
  call.location='Funes';call.province='Navarra';call.category='Servicios';call.group='D';call.places=2;
  call.educationText='Título de ESO, Graduado Escolar o equivalente.';
  call.acceptedQualifications=['eso'];
  call.requirements=[call.educationText,'Permiso de conducir clase B en vigor.'];
  call.language=null;call.languageStatus='unknown';call.deadline=null;call.status='Cerrada';
  call.description='Dos plazas laborales fijas a jornada completa por oposición y relación subsidiaria para contratación temporal. El BON de 01/10/2026 establece 30 días hábiles para solicitudes desde el día siguiente; no se calcula el último día absoluto. El anexo II contiene 5 temas administrativos y 14 profesionales.';
  call.topics=[...administrative.map(item=>`Administrativo · ${item}`),...professional.map(item=>`Profesional · ${item}`)];
  call.syllabusUrl=FUNES_BON;call.sourceHash=hash(page+pdfHash+bon);
  call.documents=[
    {title:'Resolución de Alcaldía 957/2026 · bases y temario',url:FUNES_BASES,kind:'bases',checkedAt:now,sha256:pdfHash},
    {title:'BON 195/2026 · convocatoria y bases',url:FUNES_BON,kind:'bases',checkedAt:now,sha256:hash(bon)},
  ];
  return callSchema.parse(call);
}

export async function scrapeFunesServices(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(FUNES_PAGE);
  const pdf=await pdfText(client,FUNES_BASES);
  const bon=await client.text(FUNES_BON);
  return [parseFunesServices(page,pdf.text,pdf.sha256,bon,now)];
}
