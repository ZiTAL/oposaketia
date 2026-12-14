import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='trapagaran-auxiliar-2026';
export const TRAPAGARAN_INDEX='https://www.trapagaran.net/es-ES/Ayuntamiento/Ofertapublicadeempleo/Paginas/Procesosselectivosabiertos.aspx';
export const TRAPAGARAN_DETAIL='https://www.trapagaran.net/es-ES/Ayuntamiento/Ofertapublicadeempleo/Paginas/abierto_concurso-oposicion-auxiliar-administrativo-de-servicios-generales.aspx';
export const TRAPAGARAN_BASES='https://www.trapagaran.net/es-ES/Ayuntamiento/Ofertapublicadeempleo/auxiliar_admi_servicios_generales/20260720-bases-de-convocatoria-cas.pdf';
const BASES_SHA256='489b2b5ad365ff85b15b5e15e85690335852623d5a261843021afbbf4dc8d865';

export function parseTrapagaranAuxiliar2026(indexHtml:string,detailHtml:string,basesText:string,basesHash:string,now:string):Call{
  const index=load(indexHtml),detail=load(detailHtml);
  const listed=index('a[href]').toArray().some(node=>
    new URL(index(node).attr('href')!,TRAPAGARAN_INDEX).href===TRAPAGARAN_DETAIL
    &&/Concurso-oposición: Auxiliar administrativo de servicios generales/i.test(clean(index(node).text())));
  const linked=detail('a[href]').toArray().some(node=>
    new URL(detail(node).attr('href')!,TRAPAGARAN_DETAIL).href===TRAPAGARAN_BASES
    &&/^Bases de convocatoria/i.test(clean(detail(node).text())));
  const body=clean(detail('body').text());
  const bases=clean(basesText);
  if(!listed||!linked||basesHash!==BASES_SHA256
    ||!/Concurso-oposición: Auxiliar administrativo de servicios generales/i.test(body)
    ||!/plazo de presentación de solicitudes, comprendido entre el 3 de diciembre de 2026 y el 4 de enero de 2027/i.test(body)
    ||!/Ayuntamiento de Valle de Trápaga-Trapagaran/i.test(bases)
    ||!/una \(1\) plaza de Auxiliar Administrativo de Registro de Entrada y Servicios Generales/i.test(bases)
    ||!/concurso-oposición libre/i.test(bases))
    throw new Error('Trapagaran auxiliary administrative call or official bases changed');
  const call=baseCall(SOURCE,TRAPAGARAN_DETAIL,now,'Euskadi');
  call.id=stableId(SOURCE,'auxiliar-administrativo-registro-servicios-generales-2026');
  call.title='Auxiliar Administrativo/a de Registro de Entrada y Servicios Generales (2026)';
  call.organization='Ayuntamiento de Valle de Trápaga-Trapagaran';
  call.location='Valle de Trápaga-Trapagaran';call.province='Bizkaia';
  call.category='Administración';call.group='C2';call.places=1;
  call.status=now.slice(0,10)<'2026-12-03'?'Próximamente':now.slice(0,10)>'2027-01-04'?'Cerrada':'Abierta';
  call.deadline='2027-01-04';
  call.description='Una plaza de turno libre por concurso-oposición. La página municipal fija la presentación de solicitudes del 3 de diciembre de 2026 al 4 de enero de 2027, ambos inclusive. Consulta las bases originales para la titulación, otros requisitos y el programa; este conector no los extrae automáticamente.';
  call.documents=[{title:'Convocatoria y bases originales · BOB 136/2026',url:TRAPAGARAN_BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(indexHtml+detailHtml+basesHash);
  return callSchema.parse(call);
}

export async function scrapeTrapagaranAuxiliar2026(client:OfficialClient,now:string):Promise<Call[]>{
  const index=await client.text(TRAPAGARAN_INDEX);
  const detail=await client.text(TRAPAGARAN_DETAIL);
  const bases=await pdfText(client,TRAPAGARAN_BASES);
  return [parseTrapagaranAuxiliar2026(index,detail,bases.text,bases.sha256,now)];
}
