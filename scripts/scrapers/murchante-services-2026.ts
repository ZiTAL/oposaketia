import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,stableId} from './shared';

const SOURCE='murchante-services-2026';
export const BON='https://bon.navarra.es/es/anuncio/-/texto/2026/103/31';

export function parseMurchanteServices2026(html:string,now:string):Call{
  const $=load(html);
  const paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get();
  const text=paragraphs.join('\n');
  const allText=clean($('body').text());
  const title=clean($('p.a-titulo').text());
  if(!clean($('p.a-ambito').text()).startsWith('2. Administración Local de Navarra')
    ||!clean($('p.a-seccion').text()).startsWith('2.1. Oposiciones y concursos')
    ||clean($('p.a-denominacion').text())!=='MURCHANTE'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 103 - 28 de mayo de 2026')
    ||!title.startsWith('Concurso oposición de dos plazas de empleado de servicios múltiples')
    ||!text.includes('Ayuntamiento de Murchante con los números treinta y dos y treinta y tres')
    ||!allText.includes('1 plaza en turno libre')||!allText.includes('1 plaza en turno de promoción')
    ||!text.includes('Graduado en E.S.O., Graduado Escolar, Formación Profesional de primer grado, o de grado Medio o equivalente')
    ||!text.includes('Tener carnet de conducir en vigor para vehículos tipo B')
    ||!text.includes('plazo de veinte días naturales'))
    throw new Error('Murchanteko 2026ko zerbitzu anitzeko oinarriak aldatu dira');
  const start=paragraphs.findIndex(row=>row.includes('ANEXO II.–TEMARIO'));
  const topics:string[]=[];
  for(const row of paragraphs.slice(start+1)){
    const match=row.match(/^(\d+)\.[–-](.+)$/);
    if(match){if(Number(match[1])!==topics.length+1)throw new Error('Murchanteko gai-zerrendaren ordena aldatu da');topics.push(`${match[1]}. ${clean(match[2])}`);}
    if(topics.length===26)break;
  }
  if(start<0||topics.length!==26||!topics[0].includes('Ley 39/2015')||!topics[25].includes('Pintura'))
    throw new Error('Murchanteko 26 gaiak berrikusi behar dira');
  const call=baseCall(SOURCE,BON,now,'Navarra');
  call.id=stableId(SOURCE,'2026-dos-empleados-servicios-multiples');
  call.title='Empleado/a de servicios múltiples · concurso-oposición';
  call.organization='Ayuntamiento de Murchante';call.location='Murchante';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=2;
  call.educationText='Graduado en E.S.O., Graduado Escolar, Formación Profesional de primer grado, o de grado Medio o equivalente.';
  call.acceptedQualifications=educationIds(call.educationText);
  call.requirements=[call.educationText,'Carnet de conducir tipo B en vigor.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Dos plazas funcionariales: una en turno libre y una en promoción. Las bases fijan veinte días naturales desde el BON del 28 de mayo de 2026; no se calcula una fecha absoluta. El plazo ya transcurrió. Las bases prevén listas de contratación temporal para aspirantes sin plaza.';
  call.topics=topics;call.syllabusUrl=BON;call.sourceHash=hash(html);
  call.documents=[{title:'Convocatoria, bases y anexo II · BON 103/2026',url:BON,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeMurchanteServices2026(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseMurchanteServices2026(await client.text(BON),now)];
}
