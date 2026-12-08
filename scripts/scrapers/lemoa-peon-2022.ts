import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='lemoa-peon-2022';
export const PAGE='https://www.euskadi.eus/gobierno-vasco/-/empleo_publico/procesos-selectivos-de-estabilizacion-de-empleo-temporal/lemoa/www.lemoa.net';
const ROOT='https://www.euskadi.eus/contenidos/empleo_publico/lemoa_batzuk/es_def/adjuntos/';
export const DOCUMENTS=[
  {title:'BOB 244/2022 · Peón, bases específicas',file:'Lemoa_Peoi_6y8.pdf',sha256:'58890a358cb3a4670d087cd57b6c5805f43b1c1cb326f2570e72bfbf244440b5',marker:'Se convocan 3 plazas de la subescala'},
  {title:'BOB 30/2023 · Peón, primera corrección',file:'Lemoa_Peoi_zuzenketa.pdf',sha256:'fb5e2b03c1c247424777b6b8785c1b48c5087d759cf187146956ba09e9f72a65',marker:'Se convocan 3 plazas de peón por el turno libre'},
  {title:'BOB 192/2023 · Peón, segunda corrección',file:'Lemoa_Peoi_zuzenketa2.pdf',sha256:'27164dc8dac2e2bb7ea108f3acb04bfd367c0e595b36dc8e42ca044cf5d09035',marker:'correspondiente a 3 plazas de Peón'},
  {title:'BOB 192/2023 · bases generales corregidas',file:'Lemoa_Orokorrak_zuzenketa.pdf',sha256:'28493ac1e43221447eefc708031651e1d7eb2d9adbbf70b7b04dd973835f3cef',marker:'BASES GENERALES REGULADORAS DE LOS PROCESOS SELECTIVOS'},
] as const;

export function parseLemoaPeon2022(pageHtml:string,documents:readonly {text:string;sha256:string}[],now:string):Call {
  const $=load(pageHtml);
  const page=clean($('body').text());
  if(!page.includes('Ayuntamiento de Lemoa')||!page.includes('Tres plazas de Peón')
    ||!page.includes('02/11/2023 - 29/11/2023')||documents.length!==DOCUMENTS.length)
    throw new Error('Lemoako egonkortze-fitxa berrikusi behar da');
  for(let i=0;i<DOCUMENTS.length;i++){
    const expected=DOCUMENTS[i],document=documents[i];
    const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===ROOT+expected.file);
    if(!linked||document.sha256!==expected.sha256||!clean(document.text).includes(expected.marker)
      ||!clean(document.text).includes('Ayuntamiento de Lemoa'))
      throw new Error(`Lemoako ${expected.file} berrikusi behar da`);
  }
  const specific=clean(documents[0].text);
  if(!specific.includes('graduado escolar o equivalente')
    ||!specific.includes('El sistema de selección será el de')
    ||!specific.includes('1, de carácter preceptivo')
    ||!specific.includes('Del presente proceso selectivo no se'))
    throw new Error('Lemoako peoiaren baldintzak berrikusi behar dira');
  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'peon-estabilizacion-2022');
  call.title='Peón · estabilización 2022';
  call.organization='Ayuntamiento de Lemoa';
  call.location='Lemoa';call.province='Bizkaia';
  call.category='Servicios';call.group='AP';call.places=3;
  call.educationText='Graduado escolar o equivalente.';
  call.acceptedQualifications=['eso'];
  call.requirements=[call.educationText,'Perfil lingüístico 1 de euskera preceptivo para los puestos con fecha de preceptividad vencida.'];
  call.deadline='2023-11-29';call.status='Cerrada';call.topics=[];
  call.description='Tres plazas de peón de personal laboral fijo, turno libre, por concurso de méritos en la estabilización excepcional de 2022. Las bases específicas indican PL1 y fecha de preceptividad 05/07/2022 para el puesto mostrado; la prueba de euskera es obligatoria para los puestos con PL1 preceptivo. No hay temario de examen ni se genera bolsa de empleo. La ficha de Euskadi publica el plazo 02/11/2023–29/11/2023. El conector cubre solo este proceso histórico, no otros procesos municipales ni vacantes actuales.';
  call.documents=DOCUMENTS.map((document,i)=>({title:document.title,url:ROOT+document.file,kind:'bases' as const,checkedAt:now,sha256:documents[i].sha256}));
  call.sourceHash=hash(documents.map(document=>document.sha256).join(':'));
  return callSchema.parse(call);
}

export async function scrapeLemoaPeon2022(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PAGE);
  const documents=[];
  for(const document of DOCUMENTS)documents.push(await pdfText(client,ROOT+document.file));
  return [parseLemoaPeon2022(page,documents,now)];
}
