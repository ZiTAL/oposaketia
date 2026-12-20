import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='aranguren-stabilization-2022';
export const BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/247/8';
const posts=[
  {numbers:['3.1'],title:'Coordinador/a cultural',group:'B',education:'Licenciatura o Grado de Bellas Artes, Filosofía, Historia, Historia del Arte, Humanidades, Historia y Ciencias de la Música, Teoría de la Literatura y Literatura Comparada, Comunicación Audiovisual, Derecho, Economía, Pedagogía, Periodismo, Psicología y Relaciones Públicas y Sociología.',destination:'Servicios deportivos culturales',language:'C1Euskera',category:'Servicios' as const},
  {numbers:['6.2','6.3'],title:'Oficial de servicios múltiples',group:'C',education:'Bachillerato, formación profesional de Segundo Grado o equivalente',destination:'Servicios múltiples y limpieza viaria',language:'',category:'Servicios' as const},
  {numbers:['8.6'],title:'Empleado/a de limpieza',group:'E',education:'Certificado de escolaridad o equivalente',destination:'Limpieza edificios municipales',language:'',category:'Servicios' as const},
];

export function parseArangurenStabilization2022(html:string,now:string):Call[]{
  const $=load(html);
  const text=clean($('body').text());
  const rows=$('tr').toArray().map(row=>$(row).find('th,td').toArray().map(cell=>clean($(cell).text())));
  const postRows=rows.filter(row=>/^(?:3\.1|6\.2|6\.3|8\.6)$/.test(row[0]??''));
  const expected=posts.flatMap(post=>post.numbers.map(number=>[number,post.title==='Oficial de servicios múltiples'?'Oficial servicios múltiples':post.title==='Empleado/a de limpieza'?'Empleado/a limpieza':post.title,post.group,'Laboral Fijo','Completa',post.destination,post.education,post.language]));
  if(clean($('p.a-denominacion').first().text())!=='ARANGUREN'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 247 - 12 de diciembre de 2022')
    ||!text.includes('concurso-oposición')
    ||!text.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||postRows.length!==expected.length
    ||postRows.some((row,index)=>row.join('|')!==expected[index].join('|')))
    throw new Error('Arangurengo 2022ko BON deialdia edo oinarriak berrikusi behar dira');

  return posts.map(post=>{
    const call=baseCall(SOURCE,BASES,now,'Navarra');
    call.id=stableId(SOURCE,`2022-247-8-${post.numbers[0]}`);
    call.title=post.title;call.organization='Ayuntamiento del Valle de Aranguren';
    call.location='Valle de Aranguren';call.province='Navarra';
    call.category=post.category;call.group=post.group;call.places=post.numbers.length;
    call.educationText=post.education;call.requirements=[post.education];
    call.acceptedQualifications=post.group==='C'?['bachiller','fp-superior']:[];
    call.language=null;call.languageStatus='known';
    call.deadline=null;call.status='Cerrada';
    call.description=`Concurso-oposición de estabilización de ${post.numbers.length} plaza${post.numbers.length===1?'':'s'} laboral${post.numbers.length===1?'':'es'} fija${post.numbers.length===1?'':'s'} a jornada completa (plantilla ${post.numbers.join(', ')}). El BON 247/2022 fija 15 días naturales desde el día siguiente a su publicación para presentar solicitudes; el plazo histórico está cerrado y no se calcula el último día absoluto.${post.language?' El euskera C1 figura como mérito, no como requisito.':''} El temario consta en las bases oficiales.`;
    call.syllabusUrl=BASES;call.sourceHash=hash(html);
    call.documents=[{title:'BON 2022/247/8 · convocatoria, bases, anexo I y temarios',url:BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
    return callSchema.parse(call);
  });
}

export async function scrapeArangurenStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  return parseArangurenStabilization2022(await client.text(BASES),now);
}
