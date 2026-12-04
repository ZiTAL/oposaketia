import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='campezo-operario-2026';
export const BASES='https://www.araba.eus/botha/Boletines/2026/046/2026_046_01079_C.pdf';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-9479';
const BASES_HASH='3c117dfa9a008524d13b200a66e9f41436033e77491ceda592c161de71e8f6ec';

export function parseCampezoOperario2026(basesText:string,basesHash:string,boeHtml:string,now:string):Call{
  const bases=clean(basesText);
  const boe=clean(load(boeHtml)('body').text());
  if(basesHash!==BASES_HASH
    ||!bases.includes('AYUNTAMIENTO DE CAMPEZO')
    ||!bases.includes('2026-01079')
    ||!bases.includes('una plaza de operario/a')
    ||!bases.includes('Titulación: certificado escolaridad')
    ||!bases.includes('Poseer el permiso de conducir tipo B')
    ||!bases.includes('fecha de preceptividad a 31 de diciembre de 2027')
    ||!bases.includes('Tema 10. Igualdad de género')
    ||!boe.includes('BOE-A-2026-9479')
    ||!boe.includes('Una plaza de Operario')
    ||!boe.includes('veinte días naturales'))
    throw new Error('Kanpezuko operarioaren 2026ko deialdia berrikusi behar da');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'operario-2026');
  call.title='Operario/a · concurso-oposición libre';
  call.organization='Ayuntamiento de Campezo';
  call.location='Campezo/Kanpezu';call.province='Araba / Álava';
  call.category='Servicios';call.group='E';call.places=1;
  call.educationText='Certificado de escolaridad o título equivalente.';
  call.acceptedQualifications=[];
  call.requirements=[call.educationText,'Permiso de conducir tipo B.'];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.syllabusUrl=BASES;
  call.topics=[
    'Tema 1. La Constitución Española. Título I. De los derechos y deberes fundamentales.',
    'Tema 2. Régimen Local. Ley 7/1985, de 2 de abril, Reguladora de las Bases de Régimen Local. Competencia de la alcaldesa.',
    'Tema 3. Albañilería. Obras de albañilería.',
    'Tema 4. Carpintería de madera. Conceptos generales. Herramientas y útiles.',
    'Tema 5. Fontanería. Conceptos generales. Herramientas y útiles.',
    'Tema 6. Electricidad. Conceptos generales. Herramientas y útiles.',
    'Tema 7. Seguridad y Salud. EPIS Disposiciones mínimas de seguridad y de salud relativas a la utilización por los trabajadores de EPIs y protección contra riesgos relacionados con la exposición del ruido.',
    'Tema 8. Seguridad y Salud. Conceptos generales en la manipulación de cargas.',
    'Tema 9. Seguridad y Salud. Protecciones colectivas en obras en el espacio público.',
    'Tema 10. Igualdad de género. Conceptos generales y normativa de aplicación al ámbito.',
  ];
  call.description='Plaza funcionarial de operario/a por concurso-oposición libre. Las bases asignan perfil lingüístico 1 con preceptividad a 31 de diciembre de 2027; no se presenta como requisito actual de admisión. El BOE publicó la convocatoria el 1 de mayo de 2026 y fijó veinte días naturales desde el siguiente; el plazo está vencido, sin calcular aquí una fecha absoluta. Las bases prevén una lista de reserva para posibles nombramientos interinos. El BOE dice Administración General y las bases Administración Especial; se conserva la clasificación de las bases y se señala la discrepancia. Solo se cubre esta convocatoria histórica.';
  call.documents=[
    {title:'BOTHA 46/2026, anuncio 2026-01079 · bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2026-9479 · convocatoria',url:BOE,kind:'bases',checkedAt:now,sha256:hash(boeHtml)},
  ];
  call.sourceHash=hash(basesHash+boeHtml);
  return callSchema.parse(call);
}

export async function scrapeCampezoOperario2026(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  const boe=await client.text(BOE);
  return [parseCampezoOperario2026(bases.text,bases.sha256,boe,now)];
}
