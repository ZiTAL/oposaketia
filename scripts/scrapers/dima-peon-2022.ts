import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='dima-peon-2022';
export const LIST='https://www.dima.eus/es-ES/Ayuntamiento/Oferta-Publica-Empleo/Paginas/convocatorias-en-vigor.aspx';
export const PAGE='https://www.dima.eus/es-ES/Ayuntamiento/Oferta-Publica-Empleo/Paginas/vigor_plaza-peon-2022.aspx';
export const GENERAL='https://www.dima.eus/es-ES/Ayuntamiento/Oferta-Publica-Empleo/2022plazapeon/20230116-bases-generales.pdf';
export const SPECIFIC='https://www.dima.eus/es-ES/Ayuntamiento/Oferta-Publica-Empleo/2022plazapeon/20230116-bases-especificas.pdf';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2023-22911';
const GENERAL_HASH='2dfa325709159a1e06a05bec5ea90331b29b60a56c8d49081f74ffbd6338b65d';
const SPECIFIC_HASH='a26e0377574c54cc3207c1662a93a6c1d693d5284dc7305c61d7c7d01fdd70e1';

function linked(html:string,base:string,url:string,label:RegExp):boolean {
  const $=load(html);
  return $('a[href]').toArray().some(node=>{
    const href=$(node).attr('href');
    return !!href && new URL(href,base).href===url && label.test(clean($(node).text()));
  });
}

export function parseDimaPeon2022(listHtml:string,pageHtml:string,generalText:string,generalHash:string,specificText:string,specificHash:string,boeHtml:string,now:string):Call {
  const boe=clean(load(boeHtml)('body').text());
  if(!linked(listHtml,LIST,PAGE,/^Plaza peón 2022$/i)
    ||!linked(pageHtml,PAGE,GENERAL,/^Bases Generales/i)
    ||!linked(pageHtml,PAGE,SPECIFIC,/^Bases Específicas/i)
    ||generalHash!==GENERAL_HASH||specificHash!==SPECIFIC_HASH
    ||!clean(generalText).includes('BOB-2022a246-(II-5904)')
    ||!clean(specificText).includes('BOB-2022a246-(II-5905)')
    ||!clean(specificText).includes('correspondiente a dos plazas de peón')
    ||!boe.includes('BOE-A-2023-22911')
    ||!boe.includes('Dos plazas de Peón, de la plantilla de personal laboral fijo')
    ||!boe.includes('concurso-oposición, en turno libre')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Dimako peoi-deialdiaren agiriak berrikusi behar dira');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'peon-2022');
  call.title='Peón/a · estabilización 2022';
  call.organization='Ayuntamiento de Dima';call.location='Dima';call.province='Bizkaia';
  call.category='Servicios';call.group='AP';call.places=2;
  call.educationText='Certificado de escolaridad.';call.acceptedQualifications=[];
  call.language=null;call.languageStatus='known';
  call.requirements=['Certificado de escolaridad.','Permiso de conducir B.'];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=SPECIFIC;call.topics=[];
  call.description='Dos plazas laborales fijas de peón/a, grupo AP, por concurso-oposición y turno libre en la estabilización de 2022. Las bases específicas del BOB 246/2022 exigen certificado de escolaridad y permiso B; el PL1 de euskera no es preceptivo y se valora como mérito. El anexo I contiene cuatro temas y el anexo II describe pruebas prácticas. El BOE de 11/11/2023 fija veinte días hábiles desde el día siguiente, sin publicar aquí un último día absoluto. La inscripción histórica está cerrada aunque la página municipal siga bajo «Convocatorias en vigor». La OPE de mayo de 2022 preveía concurso, pero las bases posteriores y el BOE indican concurso-oposición. No cubre otros procesos de Dima ni acredita vacantes actuales.';
  call.documents=[
    {title:'BOB 246/2022 · bases generales de estabilización (II-5904)',url:GENERAL,kind:'bases',checkedAt:now,sha256:generalHash},
    {title:'BOB 246/2022 · bases específicas y temario (II-5905)',url:SPECIFIC,kind:'bases',checkedAt:now,sha256:specificHash},
    {title:'BOE-A-2023-22911 · convocatoria',url:BOE,kind:'guia',checkedAt:now,sha256:null},
  ];
  call.sourceHash=hash(generalHash+specificHash+hash(boe));
  return callSchema.parse(call);
}

export async function scrapeDimaPeon2022(client:OfficialClient,now:string):Promise<Call[]> {
  const list=await client.text(LIST);
  const page=await client.text(PAGE);
  const general=await pdfText(client,GENERAL);
  const specific=await pdfText(client,SPECIFIC);
  const boe=await client.text(BOE);
  return [parseDimaPeon2022(list,page,general.text,general.sha256,specific.text,specific.sha256,boe,now)];
}
