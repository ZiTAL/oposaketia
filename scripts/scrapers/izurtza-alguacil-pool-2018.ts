import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,stableId} from './shared';

const SOURCE='izurtza-alguacil-pool-2018';
export const PAGE='https://www.izurtza.eus/es-ES/Ayuntamiento/Ofertas-trabajo/Paginas/AlguacilesdelAyuntamientodeIzurtza.aspx';
export const BASES='https://www.izurtza.eus/es-ES/Ayuntamiento/Ofertas-trabajo/Alguacil/01_Convocatoria_bases.pdf';
const BASES_HASH='88343e13caf0dc8f38e0a27ca1b5d734a63f8abad72b2a374344c36bd7a61f54';

export function parseIzurtzaAlguacilPool2018(page:string,basesHash:string,now:string):Call {
  const $=load(page);
  const linked=$('a').toArray().some(a=>$(a).text().includes('Convocatoria y bases') && $(a).attr('href')===BASES);
  if(!linked||basesHash!==BASES_HASH) throw new Error('Izurtzako 2018ko aguazilen oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'alguacil-pool-2018');
  call.title='Bolsa de trabajo de alguaciles · 2018';
  call.organization='Ayuntamiento de Izurtza';
  call.location='Izurtza';call.province='Bizkaia';
  call.category='Servicios';call.group='AP';call.places=null;
  call.educationText='Certificado de Escolaridad o equivalente.';
  call.acceptedQualifications=[];
  call.requirements=[call.educationText,'Permiso de conducir B1, según la redacción de las bases.','Perfil lingüístico 1 de euskera preceptivo.'];
  call.language={name:'euskera',level:'B1'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;
  call.topics=[
    'La jardinería: conceptos generales, funciones del jardinero y manejo de herramientas.',
    'La práctica de la notificación en el Ordenamiento Jurídico.',
    'Albañilería: conceptos generales, materiales, raseos y tabiques de ladrillos.',
    'Pintura de edificios y locales: herramientas, errores y reparaciones habituales.',
    'Municipio de Izurtza: situación, historia, callejero, servicios, comunicaciones e instalaciones.',
    'Limpieza de suelo municipal y equipamientos comunitarios: conocimientos básicos.',
  ];
  call.description='Bolsa histórica de alguaciles para vacantes y sustituciones temporales mediante concurso-oposición libre. Las bases del BOB 140/2018, publicadas en el sitio municipal, exigen Certificado de Escolaridad o equivalente, permiso de conducir B1 según su redacción y PL1 preceptivo; contienen seis temas comunes. El plazo relativo de veinte días naturales desde el BOB está cerrado; no se calcula un último día absoluto. La bolsa no garantiza nombramiento ni equivale a una plaza fija. Esta fuente cubre solo este proceso, no otras convocatorias ni vacantes actuales.';
  call.documents=[{title:'BOB 140/2018 · convocatoria, bases y seis temas de la bolsa de alguaciles',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=basesHash;
  return callSchema.parse(call);
}

export async function scrapeIzurtzaAlguacilPool2018(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.get(PAGE);
  const bases=await client.get(BASES);
  if(!bases.body.subarray(0,5).equals(Buffer.from('%PDF-'))) throw new Error('Izurtzako oinarrien estekak ez du PDF bat itzuli');
  return [parseIzurtzaAlguacilPool2018(page.body.toString('utf8'),hash(bases.body),now)];
}
