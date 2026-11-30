import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseBonLocalArticle,parseBonLocalSummary} from './bon-local';
import {clean,stableId} from './shared';

const SOURCE='erro-2026';
const bulletin={url:'https://bon.navarra.es/es/boletin/-/sumario/2026/52',year:2026,number:52,publishedAt:'2026-03-12'};
const notices=[
  {url:'https://bon.navarra.es/es/anuncio/-/texto/2026/52/23',title:'Concurso-oposición de una plaza de empleado de servicios múltiples para la brigada del Ayuntamiento del Valle de Erro',group:'D',kind:'services'},
  {url:'https://bon.navarra.es/es/anuncio/-/texto/2026/52/24',title:'Concurso-oposición de una plaza de personal de limpieza y constitución de una relación de aspirantes para posibles sustituciones, bajas o necesidades de refuerzo',group:'E',kind:'cleaning'},
] as const;

export function parseErro2026(summary:string,articles:readonly string[],now:string):Call[]{
  const listed=parseBonLocalSummary(summary,bulletin).filter(item=>item.issuer==='ERRO');
  if(listed.length!==notices.length||articles.length!==notices.length)throw new Error('Erroko BON deialdien kopurua aldatu da');
  return notices.map((notice,index)=>{
    const item=listed.find(row=>row.url===notice.url&&row.title===notice.title);
    if(!item)throw new Error('Erroko BON deialdia edo izenburua aldatu da');
    const html=articles[index],$=load(html);
    const paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get();
    const legalText=paragraphs.join('\n');
    if(!legalText.includes('plazo de treinta días naturales')
      ||!legalText.includes('título de graduado escolar, formación profesional de primer grado o equivalente')
      ||!legalText.includes('Disponer del permiso de conducir de la clase B')
      ||!legalText.includes('ANEXO II.–MATERIAS OBJETO DE LA PRUEBA TEÓRICA'))
      throw new Error('Erroko hautaketa-oinarriak aldatu dira; eskuz berrikusi');
    if(notice.kind==='services'&&!legalText.includes('Conocimiento de euskera preceptivo B2'))throw new Error('Erroko B2 baldintza aldatu da');
    if(notice.kind==='cleaning'&&!legalText.includes('jornada parcial (43,63%)'))throw new Error('Erroko garbiketako lanaldia aldatu da');
    const call=parseBonLocalArticle(html,item,now);
    if(!call)throw new Error('Erroko BON deialdia ezin izan da egiaztatu');
    call.id=stableId(SOURCE,notice.url);call.sourceId=SOURCE;
    call.organization='Ayuntamiento del Valle de Erro';call.location='Valle de Erro';
    call.group=notice.group;call.places=1;call.status='Cerrada';call.deadline=null;
    call.educationText='Graduado Escolar, Formación Profesional de primer grado o equivalente.';
    call.acceptedQualifications=['eso','fp-medio'];
    call.requirements=[call.educationText,'Permiso de conducir B.'];
    if(notice.kind==='services'){
      call.language={name:'euskera',level:'B2'};call.languageStatus='known';call.requirements.push('Euskera B2 preceptivo.');
      call.description='Plaza laboral fija discontinua para la brigada municipal. Las bases publicadas el 12/03/2026 fijaron treinta días naturales para solicitarla. El permiso B y el euskera B2 son preceptivos. Proceso histórico cerrado; no se calcula aquí una fecha absoluta de cierre.';
    }else{
      call.language=null;call.languageStatus='unknown';
      call.description='Plaza laboral fija de limpieza a jornada parcial (43,63%) y relación para sustituciones. Las bases publicadas el 12/03/2026 fijaron treinta días naturales para solicitarla. Proceso histórico cerrado; no se calcula aquí una fecha absoluta de cierre.';
      const start=paragraphs.findIndex(row=>row.startsWith('ANEXO II.–MATERIAS OBJETO DE LA PRUEBA TEÓRICA'));
      call.topics=paragraphs.slice(start+1).filter(row=>/^\d+\.[–-]/.test(row)).slice(0,8);
      if(call.topics.length!==8)throw new Error('Erroko garbiketako zortzi gaiak aldatu dira');
    }
    call.sourceHash=hash(legalText);
    return callSchema.parse(call);
  });
}

export async function scrapeErro2026(client:OfficialClient,now:string):Promise<Call[]>{
  const summary=await client.text(bulletin.url);
  const articles=await Promise.all(notices.map(notice=>client.text(notice.url)));
  return parseErro2026(summary,articles,now);
}
