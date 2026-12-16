import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='gernika-aux-admin-2023';
export const PAGE='https://www.euskadi.eus/web01-sedeopec/es/contenidos/empleo_publico/gernika_lumo_aux_adm/es_def/index.shtml';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/gernika_lumo_aux_adm/es_def/Gernika_Lumo_Aux_adm_cas_espec_grales.pdf';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2023-23070';
const BASES_HASH='7b8321e3aae179de868fd358961946e4a257815b116d97c554970d3b140109ba';

export function parseGernikaAuxAdmin2023(html:string,boeHtml:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const boe=clean(load(boeHtml)('body').text());
  const bases=clean(basesText);
  if(!linked||basesHash!==BASES_HASH
    ||!page.includes('Ayuntamiento de Gernika-Lumo')||!page.includes('Nº Plazas: 3')
    ||!page.includes('15/11/2023')||!page.includes('14/12/2023')
    ||!boe.includes('Tres plazas de Auxiliar Administrativo/a')
    ||!boe.includes('concurso-oposición, en turno libre')
    ||!boe.includes('12 de abril de 2023')
    ||!bases.includes('BOB-2022e248-(II-6213)')
    ||!bases.includes('Se convocan 3 plazas de Auxiliar Administrativo de Tramitación de Expedientes')
    ||!bases.includes('Graduado en Educación Secundaria Obligatoria o equivalente')
    ||!bases.includes('perfil lingüístico de euskera 2'))
    throw new Error('Gernika-Lumoko administrari laguntzaileen deialdia edo oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'auxiliar-administrativo-2023');
  call.title='Tres plazas de Auxiliar Administrativo/a · estabilización 2023';
  call.organization='Ayuntamiento de Gernika-Lumo';call.location='Gernika-Lumo';call.province='Bizkaia';
  call.category='Administración';call.group='C2';call.places=3;
  call.educationText='Graduado en Educación Secundaria Obligatoria o equivalente, según las bases específicas originales.';
  call.acceptedQualifications=['eso'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 2 de euskera preceptivo, según las bases específicas originales.'];
  call.deadline='2023-12-14';call.status='Cerrada';call.syllabusUrl=BASES;call.topics=[];
  call.description='Tres plazas funcionariales C2 por turno libre y concurso-oposición en un proceso histórico de estabilización. La ficha oficial fija solicitudes del 15/11/2023 al 14/12/2023 y enlaza las bases BOB 248/2022; su anexo I contiene el temario, que aquí no se transcribe. BOE-A-2023-23070 confirma la convocatoria y señala una corrección en BOB 70/2023: consultar ambas publicaciones antes de aplicar las bases. El plazo está cerrado. Esta fuente cubre sólo este proceso y no acredita vacantes actuales ni cubre las demás convocatorias municipales.';
  call.documents=[{title:'BOB 248/2022 · bases generales y específicas (II-6213)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},{title:'BOE-A-2023-23070 · convocatoria y aviso de corrección',url:BOE,kind:'guia',checkedAt:now,sha256:null}];
  call.sourceHash=hash(basesHash+hash(boeHtml));
  return callSchema.parse(call);
}

export async function scrapeGernikaAuxAdmin2023(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const boe=await client.text(BOE);
  const bases=await pdfText(client,BASES);
  return [parseGernikaAuxAdmin2023(html,boe,bases.text,bases.sha256,now)];
}
