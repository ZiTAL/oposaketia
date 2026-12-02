import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='urdiain-stabilization-2022';
export const URDIAIN_BASES='https://bon.navarra.es/es/anuncio/-/texto/2022/247/60';
const posts=[
  {row:['Empleado servicios múltiples','D','Laboral fijo','50%','Ayuntamiento Urdiain','Graduado Escolar, FPI o equivalente','Euskera B1','Carnet conducir B'],title:'Empleado/a de servicios múltiples',education:['eso','fp-medio'] as Call['acceptedQualifications'],category:'Servicios' as const,language:'B1' as const},
  {row:['Empleado biblioteca','C','Laboral fijo','40%','Biblioteca Urdiain','Bachillerato, FPII o equivalente','Euskera C1',''],title:'Empleado/a de biblioteca',education:['bachiller','fp-superior'] as Call['acceptedQualifications'],category:'Servicios' as const,language:'C1' as const},
  {row:['Empleado limpieza','E','Laboral fijo','56%','Ayuntamiento Urdiain','Certificado escolaridad o equivalente','Euskera B1',''],title:'Empleado/a de limpieza',education:[] as Call['acceptedQualifications'],category:'Servicios' as const,language:'B1' as const},
];

export function parseUrdiainStabilization2022(html:string,now:string):Call[]{
  const $=load(html);
  const text=clean($('body').text());
  const rows=$('tr').toArray().map(row=>$(row).find('th,td').toArray().map(cell=>clean($(cell).text())));
  const postRows=rows.filter(row=>/^Empleado (?:servicios múltiples|biblioteca|limpieza)$/.test(row[0]??''));
  if(clean($('p.a-denominacion').first().text())!=='URDIAIN'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 247 - 12 de diciembre de 2022')
    ||!text.includes('ENTIDAD LOCAL CONVOCANTEAYUNTAMIENTO URDIAIN')
    ||!text.includes('concurso de méritos')
    ||!text.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||postRows.length!==posts.length
    ||posts.some((post,index)=>postRows[index].join('|')!==post.row.join('|')))
    throw new Error('Urdiaingo 2022ko deialdia edo oinarriak aldatu dira');

  return posts.map((post,index)=>{
    const call=baseCall(SOURCE,URDIAIN_BASES,now,'Navarra');
    call.id=stableId(SOURCE,`2022-247-60-${index}`);
    call.title=post.title;call.organization='Ayuntamiento de Urdiain';call.location='Urdiain';call.province='Navarra';
    call.category=post.category;call.group=post.row[1];call.places=1;
    call.educationText=post.row[5]+'.';call.acceptedQualifications=post.education;
    call.language={name:'euskera',level:post.language};call.languageStatus='known';
    call.requirements=[call.educationText,`Euskera ${post.language} obligatorio.`,...(post.row[7]?['Permiso de conducir B.']:[])];
    call.deadline=null;call.status='Cerrada';
    call.description=`Plaza laboral fija al ${post.row[3]} de jornada mediante concurso de méritos de estabilización. El BON 247/2022 fija 15 días naturales desde el día siguiente a su publicación para presentar solicitudes; el plazo histórico está cerrado y no se calcula el último día absoluto. No hay temario de examen para este concurso.`;
    call.sourceHash=hash(html);
    call.documents=[{title:'BON 2022/247/60 · convocatoria y bases',url:URDIAIN_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
    return callSchema.parse(call);
  });
}

export async function scrapeUrdiainStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  return parseUrdiainStabilization2022(await client.text(URDIAIN_BASES),now);
}
