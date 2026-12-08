import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='muxika-pools-2021';
const ROOT='https://www.muxikakoudala.eus/es-ES/informacion-institucional/Trabajo/';
const POOLS=[
  {slug:'Trabajo_2021-Ayudante-Cocina.aspx',title:'Ayudante de cocina',folder:'2021AyudanteCocina',file:'02-BOB_sukaldelaguntzaile.pdf',notice:'II-2576',sha256:'a2c888cdf5d6197802671ea770f53dea0ded09abfd628c9b20d4fc7783c8ea73'},
  {slug:'Trabajo_2021-ayudante-limpieza.aspx',title:'Ayudante de limpieza',folder:'2021AuxiliaresLimpieza',file:'02-BOB_garbitzailelaguntzaile.pdf',notice:'II-2575',sha256:'1dc251d99eb4211422cc4500785ddc781b81be0289e2c97c90562f52b38e0990'},
] as const;

export function parseMuxikaPools2021(pages:string[],documents:{text:string;sha256:string}[],now:string):Call[]{
  if(pages.length!==POOLS.length||documents.length!==POOLS.length)throw new Error('Review Muxika 2021 hiring pools');
  return POOLS.map((pool,i)=>{
    const url=ROOT+'Paginas/'+pool.slug;
    const basesUrl=ROOT+pool.folder+'/'+pool.file;
    const $=load(pages[i]);
    const title=clean($('title').text());
    const links=$('a[href]').toArray().map(node=>new URL($(node).attr('href')!,url).href);
    const bases=clean(documents[i].text);
    if(!title.includes('Ayuntamiento de Muxika')||!title.includes(pool.title)
      ||!links.includes(basesUrl)||documents[i].sha256!==pool.sha256
      ||!bases.includes('Ayuntamiento de Muxika')||!bases.includes(`BOB-2021a127-(${pool.notice})`)
      ||!bases.includes('certificado de escolaridad o título equivalente')
      ||!bases.includes('mediante el sistema de concurso'))
      throw new Error(`Review Muxika hiring pool: ${pool.slug}`);
    const call=baseCall(SOURCE,url,now,'Euskadi');
    call.id=stableId(SOURCE,pool.slug);
    call.title=pool.title+' · bolsa de trabajo 2021';
    call.organization='Ayuntamiento de Muxika';call.location='Muxika';call.province='Bizkaia';
    call.category='Servicios';call.status='Cerrada';
    call.educationText='Certificado de escolaridad o título equivalente.';
    call.requirements=[call.educationText,'Capacidad de conversación en euskera, evaluada antes de un llamamiento salvo acreditación suficiente.'];
    call.description=`Bolsa municipal histórica de auxiliares de ${i===0?'cocina':'limpieza'} por concurso de méritos, publicada en BOB 127/2021 (${pool.notice}). Las bases fijan diez días laborables desde la publicación para solicitar. La página municipal publica listas definitivas de personas admitidas. No se conoce la vigencia actual de la bolsa ni se acredita una vacante abierta. No hay temario de oposición.`;
    call.documents=[{title:`BOB 127/2021 ${pool.notice} · convocatoria y bases`,url:basesUrl,kind:'bases',checkedAt:now,sha256:documents[i].sha256}];
    call.sourceHash=hash(title+documents[i].sha256);
    return callSchema.parse(call);
  });
}

export async function scrapeMuxikaPools2021(client:OfficialClient,now:string):Promise<Call[]>{
  const pages=await Promise.all(POOLS.map(pool=>client.text(ROOT+'Paginas/'+pool.slug)));
  const documents=await Promise.all(POOLS.map(pool=>pdfText(client,ROOT+pool.folder+'/'+pool.file)));
  return parseMuxikaPools2021(pages,documents,now);
}
