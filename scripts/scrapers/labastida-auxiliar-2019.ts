import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='labastida-auxiliar-2019';
export const BASES='https://www.araba.eus/botha/Boletines/2019/059/2019_059_01472_C.pdf';
export const CORRECTION='https://www.araba.eus/botha/Boletines/2019/100/2019_100_02776_C.pdf';
export const BOE='https://boe.es/boe/dias/2019/09/10/pdfs/BOE-A-2019-12938.pdf';
const BASES_HASH='75400b6d5f457f3b26537b8bf29635b883c2392b229fdc0755eb1cf061b51d1a';
const CORRECTION_HASH='da9f0d638f62536e1725d46530725c45e8d13bfaf2f4c102c1120e17b82b457b';
const BOE_HASH='916916118471de36e27fd48aa97eee1be2dc67882e9673a4ec41825b05deafd2';

export function parseLabastidaAuxiliar2019(basesText:string,basesSha:string,correctionText:string,correctionSha:string,boeText:string,boeSha:string,now:string):Call{
  const bases=clean(basesText),correction=clean(correctionText),boe=clean(boeText);
  if(basesSha!==BASES_HASH||correctionSha!==CORRECTION_HASH||boeSha!==BOE_HASH
    ||!bases.includes('AYUNTAMIENTO DE LABASTIDA')||!bases.includes('2019-01472')
    ||!bases.includes('Puesto de trabajo: auxiliar administrativo')
    ||!bases.includes('Grupo de clasificación: C2')
    ||!bases.includes('Titulación: graduado en educación secundaria obligatoria')
    ||!bases.includes('Perfil lingüístico 2, preceptivo')
    ||!bases.includes('TEMARIO (20)')
    ||!correction.includes('AYUNTAMIENTO DE LABASTIDA')||!correction.includes('2019-02776')
    ||!correction.includes('Debió poner: 8.1… plazo 20 días hábiles')
    ||!correction.includes('Debió poner: Tema 19. Reglamento 2016/679')
    ||!boe.includes('BOE-A-2019-12938')
    ||!boe.includes('Una plaza de Auxiliar Administrativo')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Bastidako 2019ko administrari laguntzailearen oinarriak edo zuzenketa berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'auxiliar-administrativo-2019-01472');
  call.title='Auxiliar administrativo/a · oposición libre 2019';
  call.organization='Ayuntamiento de Labastida';
  call.location='Labastida';call.province='Araba / Álava';
  call.category='Administración';call.group='C2';call.places=1;
  call.educationText='Graduado en Educación Secundaria Obligatoria o título con los mismos efectos para el acceso al empleo público.';
  call.acceptedQualifications=['eso'];
  call.requirements=[call.educationText,'Perfil lingüístico 2 de euskera, preceptivo; puede acreditarse en el tercer ejercicio.'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.syllabusUrl=BASES;
  call.topics=[
    'Tema 1. Procedimiento administrativo común: interesados, actividad administrativa, normas generales, términos y plazos.',
    'Tema 2. Disposiciones y actos administrativos: requisitos, eficacia, nulidad y anulabilidad.',
    'Tema 3. Dimensión temporal del procedimiento, registro, representación, comunicaciones y notificaciones.',
    'Tema 4. Fases del procedimiento administrativo común: iniciación, ordenación, instrucción, finalización y ejecución.',
    'Tema 5. Revisión de actos en vía administrativa: revisión de oficio y recursos administrativos.',
    'Tema 6. Responsabilidad patrimonial de las Administraciones Públicas y de autoridades y personal.',
    'Tema 7. Contratación administrativa: capacidad, procedimientos de licitación y tipos de contratos.',
    'Tema 8. Organización de archivos, documentación y bases de datos.',
    'Tema 9. Régimen local, Ley 7/1985, organización y competencias municipales.',
    'Tema 10. Padrón municipal, vecinos, gestión del padrón y Consejo de Empadronamiento.',
    'Tema 11. Organización municipal: Pleno, comisiones informativas y Alcaldía.',
    'Tema 12. Régimen de sesiones y acuerdos; actas y certificaciones.',
    'Tema 13. Bienes de las entidades locales e inventario municipal.',
    'Tema 14. Haciendas locales: ingresos, impuestos, tasas, contribuciones especiales y precios públicos.',
    'Tema 15. Hecho imponible, sujeto pasivo y devengo de los impuestos locales enumerados en las bases.',
    'Tema 16. Presupuesto de las entidades locales: aprobación y entrada en vigor.',
    'Tema 17. Ordenanzas fiscales: contenido, procedimiento, aprobación y entrada en vigor.',
    'Tema 18. Gasto público local: clasificación, gestión y ordenación de pagos.',
    'Tema 19. Reglamento 2016/679: protección de datos, principios y derechos de las personas (corrección BOTHA 100/2019).',
    'Tema 20. Ley Orgánica 3/2007 e igualdad efectiva de mujeres y hombres.',
  ];
  call.description='Una plaza de funcionario/a de carrera por oposición libre, con dos ejercicios eliminatorios y prueba obligatoria de euskera PL2; las bases también prevén una bolsa para aspirantes sin plaza. El BOE-A-2019-12938 publicó la convocatoria el 10 de septiembre de 2019 y abrió veinte días hábiles; el plazo está cerrado y no se calcula un último día absoluto. BOTHA 100/2019 corrige el plazo para aportar documentación tras la propuesta, el tema 19 y un punto sobre la presentación de instancias. Esta ficha solo cubre la convocatoria de 2019; no acredita vacantes actuales ni otros procesos municipales.';
  call.documents=[
    {title:'BOTHA 59/2019, anuncio 2019-01472 · bases y 20 temas',url:BASES,kind:'bases',checkedAt:now,sha256:basesSha},
    {title:'BOTHA 100/2019, anuncio 2019-02776 · corrección',url:CORRECTION,kind:'guia',checkedAt:now,sha256:correctionSha},
    {title:'BOE-A-2019-12938 · convocatoria y plazo relativo',url:BOE,kind:'bases',checkedAt:now,sha256:boeSha},
  ];
  call.sourceHash=hash(basesText+'\n'+correctionText+'\n'+boeText);
  return callSchema.parse(call);
}

export async function scrapeLabastidaAuxiliar2019(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  const correction=await pdfText(client,CORRECTION);
  const boe=await pdfText(client,BOE);
  return [parseLabastidaAuxiliar2019(bases.text,bases.sha256,correction.text,correction.sha256,boe.text,boe.sha256,now)];
}
