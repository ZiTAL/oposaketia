import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='azuelo-services-2022';
export const BON='https://bon.navarra.es/es/anuncio/-/texto/2022/237/3';
const EXPECTED_ROW=['1','Peón servicios múltiples','E','Contratado laboral fijo','33%','Obras y servicios','Título de Graduado Escolar, Formación Profesional de primer grado o equivalente','NO','NO','Carnet de conducir B'];

export function parseAzueloServices2022(html:string,now:string):Call{
  const $=load(html);
  const text=clean($('body').text());
  const rows=$('tr').toArray().map(row=>$(row).find('th,td').toArray().map(cell=>clean($(cell).text())));
  const postRows=rows.filter(row=>row[1]==='Peón servicios múltiples');
  if(clean($('p.a-denominacion').first().text())!=='AZUELO'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 237 - 28 de noviembre de 2022')
    ||!text.includes('ENTIDAD LOCAL CONVOCANTEAYUNTAMIENTO DE AZUELO')
    ||!text.includes('a través del procedimiento de concurso de méritos')
    ||!text.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra')
    ||postRows.length!==1
    ||postRows[0].join('|')!==EXPECTED_ROW.join('|'))
    throw new Error('Azueloko 2022ko BON deialdia edo oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BON,now,'Navarra');
  call.id=stableId(SOURCE,'2022-237-3-peon-servicios-multiples');
  call.title='Peón/a de servicios múltiples · estabilización 2022';
  call.organization='Ayuntamiento de Azuelo';call.location='Azuelo';call.province='Navarra';
  call.category='Servicios';call.group='E';call.places=1;
  call.educationText='Título de Graduado Escolar, Formación Profesional de primer grado o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[call.educationText,'Permiso de conducir B.','Nacionalidad española y ausencia de condena firme por delitos contra la libertad e indemnidad sexual o trata de seres humanos, según el anexo I.'];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Plaza laboral fija al 33 % de jornada, por concurso de méritos de estabilización y turno libre. El BON 237/2022 fijó quince días naturales desde el día siguiente a su publicación para solicitarla; el plazo histórico está cerrado y no se calcula el último día absoluto. No hay temario de oposición. Esta fuente cubre sólo esta plaza, no las convocatorias de las mancomunidades ni otras vacantes municipales.';
  call.sourceHash=hash(html);
  call.documents=[{title:'BON 2022/237/3 · convocatoria, bases y anexo I',url:BON,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeAzueloServices2022(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseAzueloServices2022(await client.text(BON),now)];
}
