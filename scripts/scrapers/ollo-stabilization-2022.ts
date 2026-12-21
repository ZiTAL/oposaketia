import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const OLLO_BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/215/28';

export function parseOlloStabilization2022(html:string,now:string):Call[]{
  const $=load(html);
  const text=clean($('p').toArray().map(node=>$(node).text()).join(' '));
  const issuer=clean($('p.a-denominacion').first().text());
  const heading=$('h2').toArray().map(node=>clean($(node).text())).find(value=>value.startsWith('BOLETÍN Nº'))??'';
  if(issuer!=='VALLE DE OLLO / OLLARAN'
    ||!heading.includes('215 - 31 de octubre de 2022')
    ||!text.includes('concurso de méritos, de vacantes de puestos correspondientes al proceso extraordinario de estabilización')
    ||!text.includes('15 días naturales contados a partir del día siguiente')
    ||!text.includes('2 Administrativa C Contratada laboral fija 100% AYUNTAMIENTO DEL VALLE DE OLLO Título de Bachillerato, Formación Profesional de segundo grado o equivalente')
    ||!text.includes('3 Asistente domiciliaria D Contratada laboral fija 20 horas semanales AYUNTAMIENTO DEL VALLE DE OLLO Grado Medio Atención a la Dependencia'))
    throw new Error('Ollarango 2022ko BON deialdia edo oinarriak aldatu dira');

  const positions=[
    {key:'administrativa',title:'Administrativa',category:'Administración' as const,group:'C',education:'Título de Bachillerato, Formación Profesional de segundo grado o equivalente.',requirements:['Título de Bachillerato, Formación Profesional de segundo grado o equivalente.','Nacionalidad española.','No haber sido condenado/a por delito contra la libertad e indemnidad sexual o trata de seres humanos.']},
    {key:'asistente-domiciliaria',title:'Asistente domiciliaria',category:'Servicios' as const,group:'D',education:'Grado Medio en Atención a la Dependencia.',requirements:['Grado Medio en Atención a la Dependencia.']},
  ];
  return positions.map(position=>{
    const call=baseCall('ollo-stabilization-2022',OLLO_BASES,now,'Navarra');
    call.id=stableId('ollo-stabilization-2022',position.key);
    call.title=position.title;call.organization='Ayuntamiento del Valle de Ollo / Ollaran';
    call.location='Valle de Ollo / Ollaran';call.province='Navarra';
    call.category=position.category;call.group=position.group;call.places=1;call.educationText=position.education;
    call.requirements=position.requirements;call.deadline=null;call.status='Cerrada';
    call.description='Proceso histórico de estabilización por concurso de méritos, en régimen laboral fijo. Las bases fijan 15 días naturales desde el día siguiente a la publicación en el BON; no se calcula el último día absoluto. No se publica temario para este concurso. Cobertura limitada a esta convocatoria.';
    call.sourceHash=hash(html);
    call.documents=[{title:'BON 2022/215/28 · convocatoria, bases y anexo I',url:OLLO_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
    return callSchema.parse(call);
  });
}

export async function scrapeOlloStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  return parseOlloStabilization2022(await client.text(OLLO_BASES),now);
}
