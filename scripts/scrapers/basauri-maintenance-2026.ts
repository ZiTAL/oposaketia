import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='basauri-maintenance-2026';
export const BASAURI_LIST='https://www.basauri.eus/es/oferta-publica-de-empleo';
export const BASAURI_CALL='https://www.basauri.eus/es/puesto/responsable-de-mantenimiento-de-edificios-publicos-ope-2024';
export const BASAURI_BASES='https://www.basauri.eus/sites/basauri/files/2026-09/ii-4666_cas_1.pdf';
const BASES_SHA256='5313451a79d8c239b49dfc28baec4204928bb9f88a6d26cf20a9675bd7619772';
const TITLE='Responsable de Mantenimiento de Edificios Públicos (OPE 2024)';

export function parseBasauriMaintenance2026(listHtml:string,detailHtml:string,basesHash:string,now:string):Call{
  const list=load(listHtml),detail=load(detailHtml);
  const linked=list('article.job--teaser h4 a[href]').toArray().some(node=>
    new URL(list(node).attr('href')!,BASAURI_LIST).href===BASAURI_CALL&&clean(list(node).text())===TITLE);
  const bases=detail('.view-job-updates a[href]').toArray().some(node=>
    new URL(detail(node).attr('href')!,BASAURI_CALL).href===BASAURI_BASES&&/Convocatoria y bases específicas/i.test(clean(detail(node).text())));
  const title=clean(detail('.node__header__title h1').first().text());
  const employer=clean(detail('.field--name-field-entity-contract .field__item').first().text());
  const places=clean(detail('.field--name-field-positions-available .field__item').first().text());
  const group=clean(detail('.field--name-field-job-type .field__item').first().text());
  const updates=clean(detail('.view-job-updates').text());
  if(!linked||!bases||title!==TITLE||employer!=='Ayuntamiento de Basauri'||places!=='2'||group!=='AP'
    ||!/Listado provisional de aspirantes admitidos y excluidos/i.test(updates)||basesHash!==BASES_SHA256)
    throw new Error('Basauri maintenance process or official bases need review');
  const call=baseCall(SOURCE,BASAURI_CALL,now,'Euskadi');
  call.id=stableId(SOURCE,'responsable-mantenimiento-edificios-publicos-ope-2024');
  call.title=TITLE;call.organization=employer;call.location='Basauri';call.province='Bizkaia';
  call.category='Servicios';call.group='AP';call.places=2;
  call.status='En curso';call.deadline=null;
  call.description='Dos plazas de turno libre por concurso-oposición de la OPE 2024. Las bases se publicaron en el BOB de 04/09/2026; la ficha municipal enlaza el anuncio provisional de personas admitidas y excluidas de 16/11/2026. La inscripción ha concluido; no se calcula una fecha absoluta de cierre desde el plazo relativo. Consulta las bases para titulación, otros requisitos y programa.';
  call.documents=[{title:'Convocatoria y bases específicas · BOB 169/2026',url:BASAURI_BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(detailHtml+basesHash);
  return callSchema.parse(call);
}

export async function scrapeBasauriMaintenance2026(client:OfficialClient,now:string):Promise<Call[]>{
  const list=await client.text(BASAURI_LIST);
  const detail=await client.text(BASAURI_CALL);
  const bases=await pdfText(client,BASAURI_BASES);
  return [parseBasauriMaintenance2026(list,detail,bases.sha256,now)];
}
