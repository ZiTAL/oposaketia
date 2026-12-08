import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='lemoiz-admin-2021';
export const PAGE='https://www.euskadi.eus/web01-sedeep/es/contenidos/empleo_publico/lemoiz_administrativa/es_def/index.shtml';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/lemoiz_administrativa/es_def/adjuntos/Bases_Lemoiz_Administrativa.pdf';
const BASES_HASH='5d7ee52f0923a0052f27a2c4ac26040c97d18d86517e1cb4115078316b85f12c';

export function parseLemoizAdmin2021(html:string,text:string,sha256:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(text);
  if(!linked||!page.includes('Ayuntamiento de Lemoiz')||!page.includes('Administrativo/a')
    ||!page.includes('12/03/2021 - 14/04/2021')||sha256!==BASES_HASH
    ||!bases.includes('BOB-2021a040-(II-601)')
    ||!bases.includes('una (1) plaza de administrativo/a')
    ||!bases.includes('concurso-oposición, turno libre')
    ||!bases.includes('título de Bachiller o técnico')
    ||!bases.includes('perfil lingüístico 2 de euskera')
    ||!bases.includes('ANEXO III TEMARIO'))
    throw new Error('Lemoizko 2021eko administrari-deialdia berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'administrativo-2021');
  call.title='Administrativo/a';
  call.organization='Ayuntamiento de Lemoiz';call.location='Lemoiz';call.province='Bizkaia';
  call.category='Administración';call.group='C1';call.places=1;
  call.educationText='Título de Bachiller o Técnico.';
  call.acceptedQualifications=['bachiller','fp-medio'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 2 de euskera preceptivo, acreditable mediante prueba.'];
  call.deadline='2021-04-14';call.status='Cerrada';call.syllabusUrl=BASES;
  call.description='Una plaza de funcionario/a de carrera, turno libre, por concurso-oposición. La ficha de Euskadi publica el plazo 12/03/2021–14/04/2021. Las bases del BOB 40/2021 incluyen el temario en el anexo III; se enlaza el documento íntegro. Proceso histórico cerrado; no cubre otras convocatorias municipales ni vacantes actuales.';
  call.documents=[{title:'BOB 40/2021 · convocatoria, bases y temario (II-601)',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(sha256);
  return callSchema.parse(call);
}

export async function scrapeLemoizAdmin2021(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseLemoizAdmin2021(html,bases.text,bases.sha256,now)];
}
