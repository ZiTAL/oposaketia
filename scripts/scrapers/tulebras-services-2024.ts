import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='tulebras-services-2024';
export const BON='https://bon.navarra.es/es/anuncio/-/texto/2024/150/21';
export const BASES='https://www.tulebras.es/wp-content/uploads/Pliego-Bases-Convocatoria-Concurso-Oposicion-Servicios-Multiples-Tulebras.pdf';
export const BASES_HASH='af144ac2ce7db86614bd4c2c8ce31512b797acadd9a401e93fbd768eeb78b309';

export function parseTulebrasServices2024(html:string,basesHash:string,now:string):Call{
  const $=load(html);
  const text=clean($('body').text());
  const heading=$('p').filter((_,element)=>clean($(element).text())==='ANEXO II.–TEMARIO').first();
  const topics:string[]=[];
  for(let element=heading.next();element.length;element=element.next()){
    const value=clean(element.text());
    if(value.startsWith('Nota: Todas las materias'))break;
    const match=value.match(/^(\d+)\.\s*[–-]\s*(.+)$/);
    if(match)topics.push(match[2]);
  }
  if(clean($('p.a-denominacion').first().text())!=='TULEBRAS'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 150 - 23 de julio de 2024')
    ||!text.includes('decreto de alcaldía del Ayuntamiento de Tulebras, firmado el 25 de junio de 2024')
    ||!text.includes('provisión, mediante concurso-oposición, de una plaza de empleado de servicios múltiples')
    ||!text.includes('en régimen laboral fijo y nivel D')
    ||!text.includes('título de graduado en E.S.O, Graduado escolar, formación profesional de grado medio o equivalente')
    ||!text.includes('Estar en posesión del permiso de conducir clase B')
    ||!text.includes('quince días naturales contados a partir del día siguiente al de su publicación')
    ||topics.length!==18
    ||!topics[0].startsWith('Tulebras: población y geografía')
    ||!topics[17].startsWith('Seguridad vial: primeros auxilios')
    ||basesHash!==BASES_HASH)
    throw new Error('Tulebrasko 2024ko deialdia edo oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BON,now,'Navarra');
  call.id=stableId(SOURCE,'2024-150-21');
  call.title='Empleado/a de servicios múltiples';
  call.organization='Ayuntamiento de Tulebras';
  call.location='Tulebras';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText='Graduado en ESO, Graduado Escolar, formación profesional de grado medio o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[call.educationText,'Permiso de conducir clase B.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de una plaza laboral fija y relación de aspirantes para contratación temporal. El BON 150/2024 establece quince días naturales desde el día siguiente a su publicación para presentar solicitudes; no se calcula una fecha absoluta. Convocatoria histórica cerrada; no acredita la cobertura completa del empleo municipal.';
  call.topics=topics;call.syllabusUrl=BON;call.sourceHash=hash(html);
  call.documents=[
    {title:'BON 2024/150/21 · convocatoria, bases y temario',url:BON,kind:'bases',checkedAt:now,sha256:hash(html)},
    {title:'Bases municipales PDF · servicios múltiples 2024',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
  ];
  return callSchema.parse(call);
}

export async function scrapeTulebrasServices2024(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(BON);
  const pdf=(await client.get(BASES)).body;
  if(!pdf.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Tulebrasko udal-oinarriak ez dira PDF bat');
  return [parseTulebrasServices2024(html,hash(pdf),now)];
}
