import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='bertizarana-stabilization-2022';
export const BON='https://bon.navarra.es/es/anuncio/-/texto/2022/247/18';
const posts=[
  {level:'E',hours:'23,83%',destination:'Limpieza',education:'Certificado de escolaridad o equivalente',language:'No',other:'',qualifications:[] as Array<'eso'|'fp-medio'>},
  {level:'D',hours:'100%',destination:'Servicios Múltiples',education:'Graduado escolar, E.S.O., formación profesional de primer grado o equivalente',language:'Euskera B2 oral y B1 escrito',other:'Permiso de conducir clase B',qualifications:['eso','fp-medio'] as Array<'eso'|'fp-medio'>},
];

export function parseBertizaranaStabilization2022(html:string,now:string):Call[]{
  const $=load(html);
  const paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get().join('\n');
  const rows=$('tr').toArray().map(row=>$(row).find('th,td').toArray().map(cell=>clean($(cell).text())));
  const jobs=rows.filter(row=>row[0]==='ENCARGADO/A SERVICIOS MÚLTIPLES');
  if(clean($('p.a-denominacion').first().text())!=='BERTIZARANA'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 247 - 12 de diciembre de 2022')
    ||!clean($('p.a-titulo').first().text()).startsWith('Resolución 01-12/2022 de 1 de diciembre de la alcaldía del Ayuntamiento de Bertizarana')
    ||!paragraphs.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||!clean($('body').text()).includes('ENTIDAD LOCAL CONVOCANTEAYUNTAMIENTO DE BERTIZARANA')
    ||jobs.length!==2
    ||jobs.some((row,index)=>row.length!==10||row[1]!==posts[index].level||row[2]!=='F'||row[3]!==posts[index].hours||row[4]!==posts[index].destination||row[5]!==posts[index].education||row[6]!==posts[index].language||row[9]!==posts[index].other))
    throw new Error('Bertizaranako 2022ko BON deialdia edo I. eranskina berrikusi behar da');

  return posts.map(post=>{
    const call=baseCall(SOURCE,BON,now,'Navarra');
    call.id=stableId(SOURCE,`${post.level}-${post.destination}`);
    call.title=`Encargado/a de servicios múltiples · ${post.destination} · estabilización 2022`;
    call.organization='Ayuntamiento de Bertizarana';call.location='Bertizarana';call.province='Navarra';
    call.category='Servicios';call.group=post.level;call.places=1;
    call.educationText=post.education;call.acceptedQualifications=post.qualifications;
    call.requirements=[post.education,...(post.other?[post.other]:[])];
    call.language=null;call.languageStatus='known';
    call.deadline=null;call.status='Cerrada';
    call.description=`Plaza funcionarial de encargado/a de servicios múltiples, destino ${post.destination}, jornada ${post.hours}, mediante concurso de méritos de estabilización en turno libre. ${post.language==='No'?'Sin euskera preceptivo.':`${post.language} preceptivo.`} El BON 247/2022 fijó quince días naturales desde el día siguiente a su publicación para solicitarla; el plazo está cerrado y no se calcula el último día absoluto. No hay temario de oposición. Esta fuente histórica cubre solo las dos plazas del anexo I, no la oferta de empleo de 2026 ni futuras convocatorias.`;
    call.sourceHash=hash(html);
    call.documents=[{title:'BON 2022/247/18 · convocatoria, bases y anexo I',url:BON,kind:'bases',checkedAt:now,sha256:hash(html)}];
    return callSchema.parse(call);
  });
}

export async function scrapeBertizaranaStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  return parseBertizaranaStabilization2022(await client.text(BON),now);
}
