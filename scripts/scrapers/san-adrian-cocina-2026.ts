import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='san-adrian-cocina-2026';
export const BASES='https://bon.navarra.es/es/anuncio/-/texto/2026/113/20';
export const RESULT='https://bon.navarra.es/es/anuncio/-/texto/2026/212/24';

export function parseSanAdrianCocina2026(basesHtml:string,resultHtml:string,now:string):Call{
  const bases=load(basesHtml),result=load(resultHtml);
  const text=clean(bases('p[class^="foral-"]').text());
  const resultText=clean(result('p[class^="foral-"]').text());
  if(clean(bases('p.a-denominacion').first().text())!=='SAN ADRIÁN'
    ||!clean(bases('h2').first().text()).includes('BOLETÍN Nº 113 - 11 de junio de 2026')
    ||!clean(bases('body').text()).includes('Concurso-oposición de una plaza de oficial de cocina')
    ||!text.includes('Resolución de Alcaldía 222/2026')
    ||!text.includes('oficial de cocina de la Escuela Infantil de San Adrián (Nivel C)')
    ||!text.includes('en régimen de personal laboral fijo')
    ||!text.includes('Título de Técnico Superior en Dirección de Cocina, Técnico Superior en Restauración o Técnico Especialista en Hostelería, o título declarado equivalente')
    ||!text.includes('El plazo de presentación de solicitudes será de veinte días naturales')
    ||!text.includes('certificación negativa del Registro Central de Delincuentes Sexuales')
    ||!text.includes('Anexo II')
    ||clean(result('p.a-denominacion').first().text())!=='SAN ADRIÁN'
    ||!clean(result('h2').first().text()).includes('BOLETÍN Nº 212 - 23 de octubre de 2026')
    ||!resultText.includes('plaza vacante de oficial de cocina (nivel c) en el Ayuntamiento de San Adrián')
    ||!resultText.includes('ha acordado la contratación en régimen laboral fijo'))
    throw new Error('San Adriángo sukaldari-ofizialaren deialdia edo emaitza aldatu da');

  const call=baseCall(SOURCE,BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2026-113-20');
  call.title='Oficial de cocina · Escuela Infantil';
  call.organization='Ayuntamiento de San Adrián';call.location='San Adrián';call.province='Navarra';
  call.category='Servicios';call.group='C';call.places=1;
  call.educationText='Título de Técnico Superior en Dirección de Cocina, Técnico Superior en Restauración, Técnico Especialista en Hostelería o título declarado equivalente.';
  call.acceptedQualifications=['fp-superior'];
  call.requirements=[call.educationText,'Certificación negativa del Registro Central de Delincuentes Sexuales para el puesto con contacto habitual con menores.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de una plaza laboral fija en la Escuela Infantil. Las bases establecen veinte días naturales desde el día siguiente a su publicación en el BON; no se calcula una fecha absoluta. El BON 212/2026 publicó el acuerdo de contratación. La plaza no está abierta a solicitudes.';
  call.syllabusUrl=BASES;call.sourceHash=hash(basesHtml);
  call.documents=[
    {title:'BON 113/2026 · convocatoria, bases y anexo II (temario)',url:BASES,kind:'bases',checkedAt:now,sha256:hash(basesHtml)},
  ];
  return callSchema.parse(call);
}

export async function scrapeSanAdrianCocina2026(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await client.text(BASES);
  const result=await client.text(RESULT);
  return [parseSanAdrianCocina2026(bases,result,now)];
}
