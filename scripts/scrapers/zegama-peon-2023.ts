import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='zegama-peon-2023';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2023-13256';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/zegama_peoia/eu_def/adjuntos/zegama_peon.pdf';
const BASES_HASH='3b5c48cac9b64d69da1d1455dc8c1e1cab7fdd868bd1ea39231411113d3a4907';

export function parseZegamaPeon2023(boeHtml:string,basesText:string,basesHash:string,now:string):Call {
  const boe=clean(load(boeHtml)('body').text());
  const bases=clean(basesText);
  if(basesHash!==BASES_HASH
    ||!boe.includes('BOE-A-2023-13256')
    ||!boe.includes('Ayuntamiento de Zegama')
    ||!boe.includes('Una plaza de Peón/a Polivalente')
    ||!boe.includes('mediante el sistema de concurso, en turno libre')
    ||!boe.includes('veinte días hábiles')
    ||!boe.includes('13 de febrero de 2023')
    ||!boe.includes('19 de mayo de 2023')
    ||!bases.includes('AYUNTAMIENTO DE ZEGAMA')
    ||!bases.includes('Se convoca una (1) plaza de la categoría laboral de')
    ||!bases.includes('peón/a polivalente, por el turno libre'))
    throw new Error('Zegama: revisar la convocatoria, las bases y sus correcciones de 2023');

  const call=baseCall(SOURCE,BOE,now,'Euskadi');
  call.id=stableId(SOURCE,'peon-polivalente-2023');
  call.title='Peón/a polivalente · estabilización 2023';
  call.organization='Ayuntamiento de Zegama';call.location='Zegama';call.province='Gipuzkoa';
  call.category='Servicios';call.group='Sin clasificar';call.places=1;
  call.educationText='Consulta las bases y sus correcciones oficiales para los requisitos de acceso.';
  call.acceptedQualifications=[];call.requirements=[call.educationText];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Convocatoria histórica de una plaza laboral de peón/a polivalente por concurso en turno libre. El BOE de 3 de junio de 2023 abrió veinte días hábiles de solicitudes desde el día siguiente; no se calcula el último día. El BOE cita correcciones de las bases publicadas en el BOG 29/2023 y 96/2023, cuyo contenido no se ha verificado aquí. Por ello no se extraen requisitos, grupo ni temario de las bases originales. Esta ficha no acredita vacantes actuales ni cubre las otras plazas de la resolución.';
  call.documents=[
    {title:'BOE-A-2023-13256 · convocatoria y plazo',url:BOE,kind:'guia',checkedAt:now,sha256:hash(boeHtml)},
    {title:'BOG 247/2022 · bases específicas originales (véanse las correcciones)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
  ];
  call.sourceHash=hash(boeHtml+basesHash);
  return callSchema.parse(call);
}

export async function scrapeZegamaPeon2023(client:OfficialClient,now:string):Promise<Call[]> {
  const boe=await client.text(BOE);
  const bases=await pdfText(client,BASES);
  return [parseZegamaPeon2023(boe,bases.text,bases.sha256,now)];
}
