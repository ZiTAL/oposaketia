import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='portugalete-dumper-2026';
export const PORTUGALETE_INDEX='https://www.portugalete.org/es-ES/VivirenPortugalete/Recursos-Humanos/Paginas/procesos-selectivos-en-proceso.aspx';
export const PORTUGALETE_DETAIL='https://www.portugalete.org/es-ES/VivirenPortugalete/Recursos-Humanos/Paginas/conductor-dumper-pl1np.aspx';
export const PORTUGALETE_BASES='https://www.portugalete.org/es-ES/VivirenPortugalete/Recursos-Humanos/opes2025/20260310-anuncio-opes-ordinarias.pdf';
const BASES_SHA256='167cb755839c0ef6cd476c6a5679ae5aa9c3f372058dcd9e3c56da29e98d1fdf';

export function parsePortugaleteDumper2026(indexHtml:string,detailHtml:string,basesHash:string,now:string):Call{
  const index=load(indexHtml),detail=load(detailHtml);
  const listed=index('a[href]').toArray().some(node=>
    new URL(index(node).attr('href')!,PORTUGALETE_INDEX).href===PORTUGALETE_DETAIL
    &&/Operario\/a Conductor\/a Dumper/i.test(clean(index(node).text())));
  const linked=detail('a[href]').toArray().some(node=>
    new URL(detail(node).attr('href')!,PORTUGALETE_DETAIL).href===PORTUGALETE_BASES
    &&/^Bases\b/i.test(clean(detail(node).text())));
  const heading=clean(detail('h3.ms-WPTitle').first().text());
  const content=clean(detail('body').text().replace(/[\u200b-\u200d\ufeff]/g,' '));
  if(!listed||!linked||heading!=='Operario/a Conductor/a Dumper PL1NP'
    ||!/Turno libre\s+PL1NP\s+1(?!\d)/i.test(content)
    ||!/Fecha inicio:\s*11\/05\/2026\s*Fecha fin:\s*08\/06\/2026/i.test(content)
    ||basesHash!==BASES_SHA256)
    throw new Error('Portugalete Dumper call or official bases changed');
  const call=baseCall(SOURCE,PORTUGALETE_DETAIL,now,'Euskadi');
  call.id=stableId(SOURCE,'conductor-dumper-2026');
  call.title='Operario/a Conductor/a Dumper (2026)';
  call.organization='Ayuntamiento de Portugalete';call.location='Portugalete';call.province='Bizkaia';
  call.category='Servicios';call.group='AP';call.places=1;
  call.status='Cerrada';call.deadline='2026-06-08';
  call.description='Proceso municipal de turno libre para una plaza de operario/a conductor/a de Dumper. La ficha municipal fija el plazo de inscripción del 11 de mayo al 8 de junio de 2026. La inscripción está cerrada aunque el proceso figure en el índice «En proceso». Consulta las bases originales para los requisitos y el programa; este conector no extrae ambos automáticamente.';
  call.documents=[{title:'Anuncio y bases originales · OPE 2025',url:PORTUGALETE_BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(indexHtml+detailHtml+basesHash);
  return callSchema.parse(call);
}

export async function scrapePortugaleteDumper2026(client:OfficialClient,now:string):Promise<Call[]>{
  const index=await client.text(PORTUGALETE_INDEX);
  const detail=await client.text(PORTUGALETE_DETAIL);
  const bases=await client.get(PORTUGALETE_BASES);
  if(!bases.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Portugalete bases link is not a PDF');
  return [parsePortugaleteDumper2026(index,detail,hash(bases.body),now)];
}
