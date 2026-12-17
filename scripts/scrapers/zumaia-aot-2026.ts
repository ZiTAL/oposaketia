import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='zumaia-aot-2026';
export const INDEX='https://zumaia.eus/eu/iragarki-taula/lan-eskaintza-publikoa';
export const PAGE='https://zumaia.eus/eu/iragarki-taula/lan-eskaintza-publikoa/lan-eskaintza-zumaiako-udalerako-administrazio-orokorreko-teknikari-giza-baliabideak-eta-antolaketa-baten-kontratazioa';
export const BASES=`${PAGE}/lanbideoinarriakaotgizabaliabideak-antolaketa.pdf`;
const BASES_HASH='c146ec4a03fe4f8dfdb70a36ebb2d4d6e54899f4a5139d1032c862ede9ef458c';

export function parseZumaiaAot2026(indexHtml:string,pageHtml:string,basesText:string,basesHash:string,now:string):Call {
  const index=load(indexHtml),page=load(pageHtml);
  const row=index('tr').toArray().find(element=>clean(index(element).text()).includes('2026ILAB0004')
    &&index(element).find('a[href]').toArray().some(a=>new URL(index(a).attr('href')!,INDEX).href===PAGE));
  const links=new Set(page('a[href]').toArray().map(a=>new URL(page(a).attr('href')!,PAGE).href));
  const pageText=clean(page('body').text()),bases=clean(basesText);
  if(!row||!clean(index(row).text()).includes('2026/11/27 23:55')
    ||!pageText.includes('2026ILAB0004')||!pageText.includes('2026/11/27 23:55')
    ||!links.has(BASES)||basesHash!==BASES_HASH
    ||!bases.includes('Técnico/a Superior de Administración General del Ayuntamiento de Zumaia')
    ||!bases.includes('Grupo de clasificación: A1')
    ||!bases.includes('Licenciatura en Derecho')
    ||!bases.includes('Ciencias Políticas, Económicas o Empresariales')
    ||!bases.includes('Perfil Lingüístico 4 de euskera')
    ||!bases.includes('se aplicará a dicho puesto el perfil lingüístico C1'))
    throw new Error('Zumaia: revisar 2026ILAB0004 y sus bases');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'2026ILAB0004');
  call.title='Técnico/a Superior de Administración General (Recursos Humanos y Organización) · Zumaia 2026';
  call.organization='Ayuntamiento de Zumaia';call.location='Zumaia';call.province='Gipuzkoa';
  call.category='Administración';call.group='A1';call.places=1;
  call.educationText='Licenciatura en Derecho, Ciencias Políticas, Económicas o Empresariales, Intendente Mercantil o Actuario, o grados equivalentes, según las bases.';
  call.acceptedQualifications=[];
  call.language={name:'euskera',level:'C2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 4/C2 de euskera o equivalente; las bases prevén aplicar C1 sólo si ninguna candidatura acredita C2.','Inscripción por Lanbide y presentación de justificantes de requisitos y méritos en el registro municipal.','Consulta las bases para los demás requisitos.'];
  call.deadline='2026-11-27';call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Proceso 2026ILAB0004 para cubrir temporalmente un puesto vacante de Técnico/a Superior de Administración General. El plazo municipal terminó el 27/11/2026, aunque la ficha siga marcada «Prozesuan». Las bases prevén una bolsa para necesidades temporales posteriores, cuya vigencia actual no se ha verificado. No publican un temario enumerado. Esta ficha no cubre la futura provisión definitiva, otros procesos municipales ni acredita vacantes actuales.';
  call.documents=[{title:'Ayuntamiento de Zumaia · bases 2026ILAB0004',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(indexHtml+pageHtml+basesHash);
  return callSchema.parse(call);
}

export async function scrapeZumaiaAot2026(client:OfficialClient,now:string):Promise<Call[]> {
  const index=await client.text(INDEX),page=await client.text(PAGE),bases=await pdfText(client,BASES,false);
  return [parseZumaiaAot2026(index,page,bases.text,bases.sha256,now)];
}
