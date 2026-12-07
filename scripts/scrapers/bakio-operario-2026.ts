import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='bakio-operario-2026';
export const BAKIO_LIST='https://www.bakio.eus/es-ES/Ayuntamiento/Empleo/Paginas/default.aspx';
export const BAKIO_CALL='https://www.bakio.eus/es-ES/Ayuntamiento/Empleo/Paginas/bolsa-personal-temporal-para-la-categoria-operario-cometidos-multiples.aspx';
export const BAKIO_BASES='https://www.bakio.eus/es-ES/Ayuntamiento/Empleo/operario_cometidos_multiples/01-bases-operario-multiple-cas.pdf';
export const BAKIO_RESULTS='https://www.bakio.eus/es-ES/Ayuntamiento/Empleo/operario_cometidos_multiples/04-aldi-baterako-langileen-lan-poltsarako-behin-behineko-emaitzak.pdf';
const BASES_SHA256='c945da9e05bb9a2d19c5ddecfa782a40a399fd71d051124c3f3b306e1991f6c3';
const RESULTS_SHA256='a9d7cd7a891be9b44fe3dcab1423af23070a7504e722aa5c1c52992784d8881a';

function linked(html:string,base:string,url:string,label:RegExp){
  const $=load(html);
  return $('a[href]').toArray().filter(node=>{
    const href=$(node).attr('href');
    return href && new URL(href,base).href===url && label.test(clean($(node).text()));
  }).length===1;
}

export function parseBakioOperario2026(listHtml:string,callHtml:string,basesText:string,basesHash:string,resultsText:string,resultsHash:string,now:string):Call{
  const bases=clean(basesText),results=clean(resultsText);
  if(!linked(listHtml,BAKIO_LIST,BAKIO_CALL,/Bolsa de trabajo de personal temporal para la categoría de operario de cometidos múltiples/i)
    ||!linked(callHtml,BAKIO_CALL,BAKIO_BASES,/^Bases \(PDF/i)
    ||!linked(callHtml,BAKIO_CALL,BAKIO_RESULTS,/^Resultados provisionales de la bolsa de trabajo de operarios/i)
    ||basesHash!==BASES_SHA256||resultsHash!==RESULTS_SHA256
    ||!bases.includes('BASES REFUNDIDAS REGULADORAS DEL PROCEDIMIENTO SELECTIVO')
    ||!bases.includes('OPERARIO/A DE COMETIDOS MÚLTIPLES DEL AYUNTAMIENTO DE BAKIO')
    ||!bases.includes('Certificado de Escolaridad o equivalente')
    ||!bases.includes('permiso de conducir tipo B o B1')
    ||!bases.includes('Carácter del Perfil Lingüístico: No Preceptivo')
    ||!bases.includes('DIEZ (10) días hábiles')
    ||!results.includes('RESULTADOS PROVISIONALES DEL PRIMER EJERCICIO')
    ||!results.includes('OPERARIO/A DE COMETIDOS MÚLTIPLES'))
    throw new Error('Bakioko 2026ko operarioen lan-poltsaren agiriak berrikusi behar dira');

  const call=baseCall(SOURCE,BAKIO_CALL,now,'Euskadi');
  call.id=stableId(SOURCE,'operario-cometidos-multiples-2026');
  call.title='Operario/a de cometidos múltiples · bolsa temporal 2026';
  call.organization='Ayuntamiento de Bakio';call.location='Bakio';call.province='Bizkaia';
  call.category='Servicios';call.group='AP';call.places=null;
  call.educationText='Certificado de Escolaridad o equivalente, con acreditación oficial de la equivalencia.';
  call.acceptedQualifications=[];
  call.language=null;call.languageStatus='known';
  call.requirements=[call.educationText,'Permiso de conducir B o B1.'];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Bolsa de trabajo temporal por concurso-oposición para necesidades de la brigada de obras. Las bases refundidas fijan diez días hábiles desde el anuncio en el BOB; no se calcula un último día absoluto. El euskera no es preceptivo y se valora como mérito. El municipio publicó resultados provisionales del primer ejercicio el 19/11/2026, por lo que la inscripción ha concluido; la constitución o vigencia actual de la bolsa no está verificada. La prueba es práctica y las bases no publican un temario numerado.';
  call.documents=[
    {title:'Bases refundidas municipales · operario/a de cometidos múltiples',url:BAKIO_BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'Resultados provisionales del primer ejercicio · 19/11/2026',url:BAKIO_RESULTS,kind:'guia',checkedAt:now,sha256:resultsHash},
  ];
  call.sourceHash=hash(basesHash+resultsHash);
  return callSchema.parse(call);
}

export async function scrapeBakioOperario2026(client:OfficialClient,now:string):Promise<Call[]>{
  const list=await client.text(BAKIO_LIST);
  const page=await client.text(BAKIO_CALL);
  const bases=await pdfText(client,BAKIO_BASES);
  const results=await pdfText(client,BAKIO_RESULTS);
  return [parseBakioOperario2026(list,page,bases.text,bases.sha256,results.text,results.sha256,now)];
}
