import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='lapuebla-operario-2021';
export const BASES='https://www.araba.eus/botha/Boletines/2021/020/2021_020_00483_C.pdf';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2021-3663';
const BASES_HASH='6a1aa17c6fcf35b891df4f60b96a9ab2e4b8d3f8677d49e7a769385122db62cb';

export function parseLapueblaOperario2021(basesText:string,basesHash:string,boeHtml:string,now:string):Call{
  const bases=clean(basesText);
  const boe=clean(load(boeHtml)('body').text());
  if(basesHash!==BASES_HASH
    ||!bases.includes('AYUNTAMIENTO DE LAPUEBLA DE LABARCA')
    ||!bases.includes('2021-00483')
    ||!bases.includes('Número de plazas: 1 plaza de acceso libre')
    ||!bases.includes('Certificado de escolaridad o equivalente')
    ||!bases.includes('Perfil lingüístico: 2')
    ||!bases.includes('Fecha de preceptividad: Sin fecha de preceptividad')
    ||!bases.includes('Por estar en posesión del permiso de conducción B: 5 puntos')
    ||!bases.includes('Tema 10. El cementerio')
    ||!boe.includes('BOE-A-2021-3663')
    ||!boe.includes('Una plaza de Operario/a de Servicios Múltiples de la plantilla de personal laboral fijo')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Lapuebla de Labarcako 2021eko operarioaren oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'operario-2021-00483');
  call.title='Operario/a de servicios múltiples · concurso-oposición libre 2021';
  call.organization='Ayuntamiento de Lapuebla de Labarca';
  call.location='Lapuebla de Labarca';call.province='Araba / Álava';
  call.category='Servicios';call.group='E';call.places=1;
  call.educationText='Certificado de escolaridad o equivalente.';
  call.acceptedQualifications=[];
  call.requirements=[call.educationText];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.syllabusUrl=BASES;
  call.topics=[
    'Tema 1. Constitución española de 1978: estructura, contenido y organización territorial en el ámbito local.',
    'Tema 2. Personal al servicio de las administraciones públicas: tipología, derechos, deberes, retribuciones, negociación colectiva, incompatibilidades y régimen disciplinario.',
    'Tema 3. Aritmética: operaciones, ecuaciones de primer grado, proporcionalidad directa y sistema métrico decimal.',
    'Tema 4. Seguridad y salud en mantenimiento: maquinaria, materiales, protección, andamios, demoliciones y herramientas de construcción.',
    'Tema 5. Albañilería: muros, particiones, juntas, cerramientos y revestimientos.',
    'Tema 6. Electricidad: conceptos básicos, conductores, herramientas, averías, reparaciones y alumbrado público.',
    'Tema 7. Fontanería y carpintería: herramientas, averías, mantenimiento y reparaciones.',
    'Tema 8. Pintura de edificios y locales: herramientas, limpieza, conservación, errores y reparaciones.',
    'Tema 9. Jardinería: plantas, herramientas, cuidados y enfermedades.',
    'Tema 10. Cementerio y Reglamento de sanidad mortuoria del País Vasco: cadáveres, féretros, inhumación, exhumación y cementerios.',
  ];
  call.description='Una plaza de personal laboral fijo, a jornada completa y por concurso-oposición libre. El perfil lingüístico 2 no tiene fecha de preceptividad y el euskera se puntúa como mérito; el permiso B también es un mérito, no un requisito. El BOE publicó la convocatoria el 9 de marzo de 2021 con veinte días hábiles para solicitarla. El plazo está cerrado y no se calcula un último día absoluto. Las bases prevén una lista temporal para quienes superen las pruebas sin obtener plaza; no se cuenta como plaza adicional. Esta ficha cubre solo el anuncio BOTHA 2021-00483 y BOE-A-2021-3663, no otros procesos municipales ni vacantes actuales.';
  call.documents=[
    {title:'BOTHA 20/2021, anuncio 2021-00483 · bases y 10 temas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2021-3663 · convocatoria',url:BOE,kind:'bases',checkedAt:now,sha256:hash(boeHtml)},
  ];
  call.sourceHash=hash(basesHash+boeHtml);
  return callSchema.parse(call);
}

export async function scrapeLapueblaOperario2021(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  const boe=await client.text(BOE);
  return [parseLapueblaOperario2021(bases.text,bases.sha256,boe,now)];
}
