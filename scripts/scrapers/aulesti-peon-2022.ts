import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='aulesti-peon-2022';
export const AULESTI_PAGE='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/aulesti_peoi/es_def/index.shtml';
export const AULESTI_BASES='https://www.ivap.euskadi.eus/contenidos/empleo_publico/aulesti_peoi/es_def/adjuntos/Aulesti_peoi.pdf';
const BASES_SHA256='b17de3d5be06fe3d1bb4385b44310aa2fea8c41e4db1ff59205327a5113256be';

export function parseAulestiPeon2022(pageHtml:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(pageHtml);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,AULESTI_PAGE).href===AULESTI_BASES);
  const bases=clean(basesText);
  if(!linked||!page.includes('Ayuntamiento de Aulesti')||!page.includes('15/12/2023')||!page.includes('15/01/2024')
    ||!page.includes('Certificado de escolaridad o equivalente')
    ||basesHash!==BASES_SHA256||!bases.includes('BOB-2022c248-(II-6173)')
    ||!bases.includes('Se convoca 1 plaza de Peón')||!bases.includes('Especiales por el turno libre, por concurso-')
    ||!bases.includes('certificado de escolaridad o equivalente')
    ||!bases.includes('no es requisito de')||!bases.includes('provisión el perfil lingüístico de euskera 1')
    ||!bases.includes('ANEXO I. TEMARIO')||!bases.includes('Tema 8: Mantenimiento y conservación'))
    throw new Error('Aulestiko 2022ko peoi-deialdiaren agiriak berrikusi behar dira');

  const call=baseCall(SOURCE,AULESTI_PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'peon-estabilizacion-2022');
  call.title='Peón/a · estabilización 2022';
  call.organization='Ayuntamiento de Aulesti';call.location='Aulesti';call.province='Bizkaia';
  call.category='Servicios';call.group='AP';call.places=1;
  call.educationText='Certificado de escolaridad o equivalente.';
  call.acceptedQualifications=[];
  call.language=null;call.languageStatus='known';
  call.requirements=[call.educationText];
  call.deadline='2024-01-15';call.status='Cerrada';
  call.syllabusUrl=AULESTI_BASES;call.topics=[];
  call.description='Una plaza laboral de peón/a AP por concurso-oposición y turno libre en la estabilización de 2022. El PL1 no es requisito de provisión para el puesto, sin fecha de preceptividad, y el euskera se valora como mérito. El anexo I de las bases del BOB 248/2022 contiene ocho temas. La ficha de IVAP indica solicitudes del 15/12/2023 al 15/01/2024. Proceso histórico cerrado; no acredita otras convocatorias municipales ni vacantes actuales.';
  call.documents=[{title:'BOB 248/2022 · bases generales, específicas y temario (II-6173)',url:AULESTI_BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeAulestiPeon2022(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(AULESTI_PAGE);
  const bases=await pdfText(client,AULESTI_BASES);
  return [parseAulestiPeon2022(page,bases.text,bases.sha256,now)];
}
