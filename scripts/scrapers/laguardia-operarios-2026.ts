import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='laguardia-operarios-2026';
export const BASES='https://www.araba.eus/botha/Boletines/2026/021/2026_021_00398_C.pdf';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-5258';
const BASES_HASH='e8224513835a6cd84d2173765ab258ea3e08392cc5cc3a583793e86978900b71';

export function parseLaguardiaOperarios2026(basesText:string,basesHash:string,boeHtml:string,now:string):Call{
  const bases=clean(basesText);
  const boe=clean(load(boeHtml)('body').text());
  if(basesHash!==BASES_HASH
    ||!bases.includes('AYUNTAMIENTO DE LAGUARDIA')
    ||!bases.includes('2026-00398')
    ||!bases.includes('dos (2) plazas de operarios')
    ||!bases.includes('certificado de escolaridad o equivalente')
    ||!bases.includes('sin fecha de preceptividad vencida')
    ||!bases.includes('Se valorará como merito la acreditación de perfiles lingüísticos')
    ||!bases.includes('5.2. Estar en posesión del carnet de conducir B')
    ||!bases.includes('Tema 12. Elementos y conocimientos básicos de cerrajería')
    ||!boe.includes('BOE-A-2026-5258')
    ||!boe.includes('Dos plazas de Operario/a de la plantilla de personal laboral fijo')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Biasteriko 2026ko operarioen oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'operarios-2026-00398');
  call.title='Operario/a · concurso-oposición libre 2026';
  call.organization='Ayuntamiento de Laguardia';
  call.location='Laguardia';call.province='Araba / Álava';
  call.category='Servicios';call.group='E';call.places=2;
  call.educationText='Certificado de escolaridad o equivalente.';
  call.acceptedQualifications=[];
  call.requirements=[call.educationText];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.syllabusUrl=BASES;
  call.topics=[
    'Tema 1. Constitución Española: principios generales y derechos y deberes fundamentales (artículos 10 a 55).',
    'Tema 2. Estatuto de Autonomía del País Vasco: competencias (artículos 10 a 12) y poderes (artículos 24 a 39).',
    'Tema 3. Ley 7/1985, de Bases del Régimen Local, título II (artículos 11 a 30).',
    'Tema 4. Igualdad: artículos 1, 2, 3 y 7 del Decreto Legislativo 1/2023 y artículos 1 a 22 de la Ley Orgánica 3/2007.',
    'Tema 5. Ley 10/1982, básica de normalización del uso del Euskera, artículos 1 a 14.',
    'Tema 6. Ley Orgánica 3/2018, protección de datos: principios (artículos 4 a 10) y derechos (artículos 11 a 18).',
    'Tema 7. Real Decreto 773/1997: equipos de protección individual, artículos 2 a 10 y anexos I y II.',
    'Tema 8. Residuos de construcción y demolición: artículo 9 del Decreto 112/2012 y capítulo II del título III de la Ley 7/2022.',
    'Tema 9. Ley 31/1995, de Prevención de Riesgos Laborales.',
    'Tema 10. Albañilería: materiales, herramientas, maquinaria y trabajos.',
    'Tema 11. Fontanería: herramientas, equipos y materiales de conducción del agua.',
    'Tema 12. Cerrajería: herramientas y técnicas de pintar, según la redacción de las bases.',
  ];
  call.description='Dos plazas de personal laboral fijo del grupo E mediante concurso-oposición libre. El permiso B y el euskera se valoran como méritos; el perfil lingüístico 1 no tiene fecha de preceptividad vencida. El BOE publicó la convocatoria el 6 de marzo de 2026 con veinte días hábiles desde el día siguiente; la inscripción está cerrada y no se calcula un vencimiento absoluto. Las bases incluyen una bolsa para necesidades temporales, sin convertirla en plazas adicionales. Esta ficha cubre solo el anuncio BOTHA 2026-00398 y la convocatoria BOE-A-2026-5258, no otros procesos municipales.';
  call.documents=[
    {title:'BOTHA 21/2026, anuncio 2026-00398 · bases y 12 temas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2026-5258 · convocatoria',url:BOE,kind:'bases',checkedAt:now,sha256:hash(boeHtml)},
  ];
  call.sourceHash=hash(basesHash+boeHtml);
  return callSchema.parse(call);
}

export async function scrapeLaguardiaOperarios2026(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  const boe=await client.text(BOE);
  return [parseLaguardiaOperarios2026(bases.text,bases.sha256,boe,now)];
}
