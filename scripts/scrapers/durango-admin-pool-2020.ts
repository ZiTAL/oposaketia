import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='durango-admin-pool-2020';
export const PAGE='https://www.durango.eus/es/convocatorias-finalizadas/-/asset_publisher/OqtbbIe44VzA/content/id/70966';
export const BASES='https://www.durango.eus/documents/36953/69113/Bases+BOB+n%C2%BA+108+de+9+de+junio+de+2020.pdf/bb37018c-3e00-d5a2-67c8-34ae62729412?t=1605522772046';
const BASES_HASH='93191b27bfd2b8554a43cf3136246bcfba1615c84234d2a198848b87947f24d4';

export function parseDurangoAdminPool2020(pageHtml:string,basesText:string,basesHash:string,now:string):Call{
  const $=load(pageHtml);
  const linked=$('a[href]').toArray().some(node=>{
    const href=$(node).attr('href');
    return !!href&&new URL(href,PAGE).href===BASES&&/Bases: BOB nº 108 de 9 de junio de 2020/.test(clean($(node).text()));
  });
  const bases=clean(basesText);
  if(!linked||basesHash!==BASES_HASH
    ||!bases.includes('BOB-2020a108-(II-1637)')
    ||!bases.includes('Ayuntamiento de Durango')
    ||!bases.includes('bolsa de trabajo de administrativo/a')
    ||!bases.includes('Subgrupo C-1 de titulación, con PL3 preceptivo')
    ||!bases.includes('Título de Bachiller, Técnico o equivalente')
    ||!bases.includes('nuevo plazo de presentación de instancias de 10 días hábiles')
    ||!bases.includes('Tema 30: El derecho sancionador'))
    throw new Error('Durangoko 2020ko administrari-poltsaren oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'administrativo-bolsa-bob-2020-ii-1637');
  call.title='Bolsa de trabajo de Administrativo/a · concurso-oposición libre 2020';
  call.organization='Ayuntamiento de Durango';call.location='Durango';call.province='Bizkaia';
  call.category='Administración';call.group='C1';call.places=null;
  call.educationText='Título de Bachiller, Técnico o equivalente.';
  call.acceptedQualifications=[];
  call.requirements=[call.educationText,'Perfil lingüístico 3 de euskera preceptivo.'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;
  call.description='Bolsa de trabajo para necesidades temporales del Ayuntamiento de Durango, sus organismos autónomos y empresas públicas municipales. Concurso-oposición de acceso libre, subgrupo C1 y PL3 preceptivo. Las bases modificadas del BOB 108/2020 contienen 30 temas y concedieron diez días hábiles desde su publicación; la página municipal clasifica el proceso como finalizado. No se cuenta una plaza fija ni se infiere que la bolsa siga vigente. No cubre otros procesos de Durango ni vacantes actuales.';
  call.documents=[{title:'BOB 108/2020, II-1637 · bases modificadas y temario de 30 temas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash+hash(pageHtml));
  return callSchema.parse(call);
}

export async function scrapeDurangoAdminPool2020(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseDurangoAdminPool2020(page,bases.text,bases.sha256,now)];
}
