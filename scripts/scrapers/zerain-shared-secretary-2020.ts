import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='zerain-shared-secretary-2020';
export const PAGE='https://www.ivap.euskadi.eus/webivap00-a2enpleg/eu/contenidos/empleo_publico/agrupa_segu_zera_muti_secre/eu_def/index.shtml';
export const BASES='https://www.ivap.euskadi.eus/contenidos/empleo_publico/agrupa_segu_zera_muti_secre/eu_def/adjuntos/Oinarriak_Segura_Zerain_Idazkaritza.pdf';
const BASES_HASH='aa2c2dd2208cd8b3bd8ec3dec454d348b7a903ee991cce2aaff1c264ceddf4c2';

export function parseZerainSharedSecretary2020(html:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(basesText);
  if(!linked||!page.includes('Segura, Zerain eta Mutiloako Udal elkartea')
    ||!page.includes('2020/06/25 - 2020/07/22')
    ||basesHash!==BASES_HASH
    ||!bases.includes('AGRUPACIÓN DE MUNICIPIOS DE SEGURA,')
    ||!bases.includes('de 5 de junio de 2020 en Zerain y Mutiloa')
    ||!bases.includes('puesto de trabajo de secretario/a inter-')
    ||!bases.includes('ventor/a de tercer grado de la Asociación Municipal Segura')
    ||!bases.includes('En cuanto a la jornada laboral, en Segura será el 60 %, en')
    ||!bases.includes('Zerain el 20 % y en Mutiloa el 20 %')
    ||!bases.includes('Grupo de Clasificación A1')
    ||!bases.includes('título universitario de licenciatura o grado')
    ||!bases.includes('perfil lingüístico 4')
    ||!bases.includes('20 días hábiles')
    ||!bases.includes('TEMARIO'))
    throw new Error('Zerain: revisar la convocatoria conjunta y las bases de 2020');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'segura-zerain-mutiloa-secretary-2020');
  call.title='Secretaría-Intervención de Segura, Zerain y Mutiloa · interinidad 2020';
  call.organization='Agrupación de municipios de Segura, Zerain y Mutiloa';
  call.location='Segura, Zerain y Mutiloa';call.province='Gipuzkoa';
  call.category='Administración';call.group='A1';call.places=1;
  call.educationText='Título universitario de licenciatura o grado exigido para el subgrupo A1.';
  call.acceptedQualifications=['grado'];
  call.language={name:'euskera',level:'C2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 4 preceptivo; las bases permiten participar con perfil 3 y aplicarlo sólo si ninguna persona aspirante acredita el perfil 4.'];
  call.deadline='2020-07-22';call.status='Cerrada';call.syllabusUrl=BASES;call.topics=[];
  call.description='Convocatoria histórica de una plaza interina de Secretaría-Intervención de la agrupación municipal, por concurso-oposición. Las bases asignan el 20 % de la jornada a Zerain. La ficha de IVAP indica solicitudes del 25 de junio al 22 de julio de 2020; el BOG 118/2020 contiene bases y temario. No acredita vigencia de la bolsa, vacantes actuales ni otras convocatorias de Zerain.';
  call.documents=[{title:'BOG 118/2020 · convocatoria conjunta, bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeZerainSharedSecretary2020(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseZerainSharedSecretary2020(html,bases.text,bases.sha256,now)];
}
