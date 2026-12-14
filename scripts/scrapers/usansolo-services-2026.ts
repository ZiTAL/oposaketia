import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='usansolo-services-2026';
export const INDEX='https://www.usansolo.eu/es-ES/servicios/Paginas/empleo-publico.aspx';
export const PAGE='https://www.usansolo.eu/es-ES/servicios/Paginas/enplegu-publikoa-zerbitzu-anitzak.aspx';
export const BASES='https://www.usansolo.eu/es-ES/servicios/enplegu_publikoa_zerbitzu_anitzak/01-convocatoria-y-bases.pdf';
const BASES_SHA256='08731ecd4686dba42b06c0eaf22acc147c1a6aa91efdd933385afefd76a2c6ab';

export function parseUsansoloServices2026(indexHtml:string,pageHtml:string,basesText:string,basesHash:string,now:string):Call{
  const index=load(indexHtml);
  const page=load(pageHtml);
  const hasLink=(html:ReturnType<typeof load>,base:string,target:string)=>html('a[href]').toArray().some(element=>{
    try{return new URL(html(element).attr('href')!,base).href===target;}
    catch{return false;}
  });
  const bases=clean(basesText);
  if(!hasLink(index,INDEX,PAGE)||!hasLink(page,PAGE,BASES)
    ||!clean(page('body').text()).includes('Oferta Operario/a de servicios múltiples')
    ||basesHash!==BASES_SHA256
    ||!bases.includes('DECRETO DE ALCALDÍA')
    ||!bases.includes('Fecha decreto: 09/11/2026')
    ||!bases.includes('CONTRATACION DE DOS OPERARIO/AS DE SERVICIOS MÚLTIPLES')
    ||!bases.includes('Ayuntamiento de Usansolo')
    ||!bases.includes('Grupo: AP')
    ||!bases.includes('certificado de escolaridad o')
    ||!bases.includes('carnet de conducir clase B')
    ||!bases.includes('recepción y gestión de las ofertas')
    ||!bases.includes('a través del Lanbide- Servicio Vasco de Empleo'))
    throw new Error('Usansoloko zerbitzu anitzeko langileen deialdia edo oinarriak aldatu dira');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'operarios-servicios-multiples-2026');
  call.title='Dos operarios/as de servicios múltiples · 2026';
  call.organization='Ayuntamiento de Usansolo';call.location='Usansolo';call.province='Bizkaia';
  call.category='Servicios';call.group='AP';call.places=2;
  call.educationText='Certificado de escolaridad o equivalente.';
  call.requirements=['Certificado de escolaridad o equivalente.','Carnet de conducir clase B.','Certificado de delitos de naturaleza sexual.'];
  call.deadline=null;call.status='Pendiente de confirmar';
  call.description='Convocatoria municipal del 09/11/2026 para contratar temporalmente a dos operarios/as de servicios múltiples por un máximo de tres años. Selección por concurso con gestión de ofertas mediante Lanbide. Las bases indican PL1 para el puesto, pero valoran el euskera como mérito; no se infiere que sea requisito. No se publica una fecha final de solicitud en la página o las bases. Consulta el anuncio de Lanbide para confirmar si aún admite candidaturas.';
  call.documents=[{title:'Convocatoria y bases municipales (09/11/2026)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(indexHtml+pageHtml+basesHash);
  return callSchema.parse(call);
}

export async function scrapeUsansoloServices2026(client:OfficialClient,now:string):Promise<Call[]>{
  const index=await client.text(INDEX);
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseUsansoloServices2026(index,page,bases.text,bases.sha256,now)];
}
