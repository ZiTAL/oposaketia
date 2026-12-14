import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='lezama-aparejador-2022';
export const LEZAMA_PAGE='https://www.lezama.eus/es-ES/Ayuntamiento/empleo/Paginas/OfertaPublicadeEmpleo.aspx';
export const LEZAMA_BASES='https://www.lezama.eus/es-ES/Ayuntamiento/empleo/convocatoria_aparejador/20221226-aparejador-bases.pdf';
export const LEZAMA_CORRECTION='https://www.lezama.eus/es-ES/Ayuntamiento/empleo/convocatoria_aparejador/20221226-anuncio-rectificacion-aparejador-bases.pdf';
export const LEZAMA_BOE='https://www.lezama.eus/es-ES/Ayuntamiento/empleo/convocatoria_aparejador/20240423-boe-resolucion-convocatoria-plaza.pdf';
const BASES_SHA256='74fc27aea065489b5c3656be6aa8c1db9396052084a3aa1e024b147e0db091b1';
const CORRECTION_SHA256='f34111187e25dff7d85fe18b9ea84d4435fc381f1a286ae28a83d4e706b744be';
const BOE_SHA256='2e255860e7778a0ed5194eb3e84710f139078516da61db97ada389c3abe30e9d';

export function parseLezamaAparejador2022(pageHtml:string,basesText:string,basesHash:string,correctionText:string,correctionHash:string,boeText:string,boeHash:string,now:string):Call {
  const $=load(pageHtml);
  const links=[LEZAMA_BASES,LEZAMA_CORRECTION,LEZAMA_BOE].every(url=>$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,LEZAMA_PAGE).href===url));
  const page=clean($('#main-content').text());
  const bases=clean(basesText),correction=clean(correctionText),boe=clean(boeText);
  if(!links||!page.includes('Convocatoria de estabilización de empleo temporal')||!page.includes('Aparejador/a')
    ||basesHash!==BASES_SHA256||!bases.includes('BOB-2022a244-(II-5769)')
    ||!bases.includes('provisión de 1 plaza de')||!bases.includes('Aparejador/a, pertenecientes')||!bases.includes('Grupo A, Subgrupo A2')
    ||correctionHash!==CORRECTION_SHA256||!correction.includes('BOB-2023a006-(II-6462)')
    ||!correction.includes('error material observado en el texto en euskera')
    ||boeHash!==BOE_SHA256||!boe.includes('BOE-A-2024-8101')
    ||!boe.includes('Una plaza de Aparejador/a')||!boe.includes('veinte días hábiles'))
    throw new Error('Lezama aparejador call or official documents changed');

  const call=baseCall(SOURCE,LEZAMA_PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'aparejador-estabilizacion-2022');
  call.title='Aparejador/a · estabilización 2022';
  call.organization='Ayuntamiento de Lezama';call.location='Lezama';call.province='Bizkaia';
  call.category='Servicios';call.group='A2';call.places=1;call.status='Cerrada';
  call.description='Una plaza de aparejador/a A2 por concurso-oposición de turno libre en la estabilización de 2022. El BOE publicó la convocatoria el 23/04/2024 con un plazo de veinte días hábiles desde el día siguiente. El plazo está cerrado; este conector no calcula una fecha límite ni extrae titulación, otros requisitos o temario. Consulta las bases y su corrección.';
  call.documents=[
    {title:'BOB 244/2022 · convocatoria y bases (II-5769)',url:LEZAMA_BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOB 6/2023 · corrección de las bases (II-6462)',url:LEZAMA_CORRECTION,kind:'bases',checkedAt:now,sha256:correctionHash},
    {title:'BOE 99/2024 · anuncio de convocatoria (BOE-A-2024-8101)',url:LEZAMA_BOE,kind:'guia',checkedAt:now,sha256:boeHash}
  ];
  call.sourceHash=hash(pageHtml+basesHash+correctionHash+boeHash);
  return callSchema.parse(call);
}

export async function scrapeLezamaAparejador2022(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(LEZAMA_PAGE);
  const bases=await pdfText(client,LEZAMA_BASES);
  const correction=await pdfText(client,LEZAMA_CORRECTION);
  const boe=await pdfText(client,LEZAMA_BOE);
  return [parseLezamaAparejador2022(page,bases.text,bases.sha256,correction.text,correction.sha256,boe.text,boe.sha256,now)];
}
