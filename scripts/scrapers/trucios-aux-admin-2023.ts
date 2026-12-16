import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='trucios-aux-admin-2023';
export const PAGE='https://www.euskadi.eus/web01-sedeopec/es/contenidos/empleo_publico/trucios_aux_admini/es_def/index.shtml';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/trucios_aux_admini/es_def/BASESTrucios.pdf';
export const BOE='https://boe.es/diario_boe/txt.php?id=BOE-A-2023-9671';
const BASES_SHA256='d5a1f634ded9b326379dc9d41ce2c25ac5509815f675606e9e0aa0a32d43b66b';

export function parseTruciosAuxAdmin2023(pageHtml:string,boeHtml:string,basesHash:string,now:string):Call {
  const $=load(pageHtml);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const boe=clean(load(boeHtml)('body').text());
  if(!linked||basesHash!==BASES_SHA256
    ||!page.includes('AYUNTAMIENTO DE TRUCIOS')||!page.includes('auxiliar administrativo')
    ||!page.includes('21/04/2023 - 22/05/2023')||!page.includes('Nº Plazas: 1')
    ||!boe.includes('BOE-A-2023-9671')||!boe.includes('Ayuntamiento de Trucíos')
    ||!boe.includes('Una plaza de Auxiliar Administrativo')
    ||!boe.includes('subgrupo C-2, de la plantilla de personal laboral fijo')
    ||!boe.includes('sistema de concurso, en turno libre')
    ||!boe.includes('Boletín Oficial de Bizkaia» número 236'))
    throw new Error('Trucios 2023 call or official documents changed');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'auxiliar-administrativo-2023');
  call.title='Auxiliar Administrativo · estabilización 2023';
  call.organization='Ayuntamiento de Trucios-Turtzioz';call.location='Trucios-Turtzioz';call.province='Bizkaia';
  call.category='Administración';call.group='C2';call.places=1;
  call.educationText='Título de Graduado en Educación Secundaria Obligatoria, o equivalente (ficha oficial de Euskadi).';
  call.acceptedQualifications=['eso'];
  call.requirements=[call.educationText];
  call.deadline='2023-05-22';call.status='Cerrada';
  call.description='Una plaza histórica de Auxiliar Administrativo laboral fijo por concurso en turno libre. El BOE confirma la convocatoria y remite a las bases específicas en BOB 236/2022; el PDF enlazado por Euskadi contiene la corrección de bases generales del BOB 247/2022 y es escaneado. La ficha de Euskadi fija el cierre el 22/05/2023. No se extrae temario ni se afirma cobertura de otras convocatorias municipales o vacantes actuales.';
  call.documents=[
    {title:'BOE-A-2023-9671 · convocatoria',url:BOE,kind:'guia',checkedAt:now,sha256:null},
    {title:'BOB 247/2022 · corrección de bases generales (II-6200)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}
  ];
  call.sourceHash=hash(basesHash+hash(boe));
  return callSchema.parse(call);
}

export async function scrapeTruciosAuxAdmin2023(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(PAGE);
  const boe=await client.text(BOE);
  const bases=await pdfText(client,BASES);
  return [parseTruciosAuxAdmin2023(page,boe,bases.sha256,now)];
}
