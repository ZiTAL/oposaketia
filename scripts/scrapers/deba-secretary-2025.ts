import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='deba-secretary-2025';
export const INDEX='https://www.deba.eus/es/tramites/empleo-municipal';
export const PAGE=INDEX+'/secretario-a-clase-segunda-concurso-oposicion-interinidad';
export const BASES=PAGE+'/c2506590.pdf/@@download/file';
const BASES_HASH='a78acad7d6f4108355e553702b8814b366674be75bf80ff37dc1e4a0374239ea';

function municipalLink(href:string):string {
  // The Plone page exposes internal backend URLs for its own attachments.
  return new URL(href.replace(/^http:\/\/backend:8080\/Plone/,''),PAGE).href;
}

export function parseDebaSecretary2025(indexHtml:string,pageHtml:string,basesText:string,basesHash:string,now:string):Call {
  const index=load(indexHtml),page=load(pageHtml);
  const listed=index('a[href]').toArray().some(a=>new URL(index(a).attr('href')!,INDEX).href===PAGE && /Secretario\/a \(clase segunda\)/i.test(clean(index(a).text())));
  const linked=page('a[href]').toArray().some(a=>municipalLink(page(a).attr('href')!)===BASES && /Bases generales/i.test(clean(page(a).text())));
  const bases=clean(basesText);
  if(!listed||!linked||basesHash!==BASES_HASH
    ||!bases.includes('Decreto de Alcaldía 603/2025')
    ||!bases.includes('puesto de Secretaría (clase segunda)')
    ||!bases.includes('sistema de concurso-oposición')
    ||!bases.includes('Grupo: A1')
    ||!bases.includes('Perfil lingüístico: C2C2, preceptivo')
    ||!bases.includes('licenciatura o grado')
    ||!bases.includes('dentro del plazo de 10 días')
    ||!bases.includes('ANEXO I')||!bases.includes('TEMARIO'))
    throw new Error('Debako 2025eko Idazkaritza deialdia berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'secretaria-interinidad-2025');
  call.title='Secretaría (clase segunda) · interinidad 2025';
  call.organization='Ayuntamiento de Deba';call.location='Deba';call.province='Gipuzkoa';
  call.category='Administración';call.group='A1';call.places=1;
  call.educationText='Licenciatura o grado exigido para el subgrupo A1.';
  call.acceptedQualifications=['grado'];
  call.language={name:'euskera',level:'C2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Nacionalidad española.','Perfil lingüístico C2C2 preceptivo; las bases prevén aplicar C1C1 sólo si ninguna persona aspirante acredita C2C2.'];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;call.topics=[];
  call.description='Convocatoria histórica para cubrir interinamente un puesto vacante de Secretaría, clase segunda, mediante concurso-oposición. El BOG 233/2025 contiene las bases y el temario de 18 temas. El plazo era de diez días hábiles desde la publicación del 4 de diciembre de 2025; no se calcula un último día absoluto. La página municipal publica resultados y una propuesta de nombramiento de octubre de 2026. Este registro no acredita una vacante actual ni cubre otros procesos de Deba.';
  call.documents=[{title:'BOG 233/2025 · convocatoria, bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeDebaSecretary2025(client:OfficialClient,now:string):Promise<Call[]> {
  const index=await client.text(INDEX);
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseDebaSecretary2025(index,page,bases.text,bases.sha256,now)];
}
