import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='los-arcos-admin-pool-2025';
export const PAGE='https://www.losarcos.es/noticias/convocatoria-para-la-constitucion-a-traves-de-pruebas-selectivas-de-una-relacion-de-aspirantes-al-desempeno-mediante-contratacion-temporal-del-puesto-de-trabajo-de-oficial-administrativo-para-el/';
export const BASES='https://www.losarcos.es/wp-content/uploads/2025/01/Bases_Lista_Sustitucion_Oficial_Administrativo_-_SEFYCU_134383.pdf';
export const CORRECTION='https://www.losarcos.es/wp-content/uploads/2025/01/Resolucion_N_37_de_24012025_Resolucion_aclaracion_correccion_bases_tema_10_convocatoria_temporal_ofi.pdf';
const BASES_HASH='c74c7545854e5360f30d366043d8ca48b52af13a6352cc7937e6ff1c3f734699';
const CORRECTION_HASH='1708f4438a9fc373ec55fd41e7bfc746eede56b3b2fd245794608ec4508a52a9';

export function parseLosArcosAdminPool2025(page:string,basesText:string,basesHash:string,correctionText:string,correctionHash:string,now:string):Call {
  const $=load(page);
  const text=clean(basesText);
  const correction=clean(correctionText);
  if(!clean($('h2.noticia_titulo').text()).includes('Oficial Administrativo para el Ayuntamiento de Los Arcos')
    ||$('a[href]').filter((_,a)=>$(a).attr('href')===BASES).length!==1
    ||$('a[href]').filter((_,a)=>$(a).attr('href')===CORRECTION).length!==1
    ||basesHash!==BASES_HASH ||correctionHash!==CORRECTION_HASH
    ||!text.includes('oficial administrativo para el Ayuntamiento de Los Arcos')
    ||!text.includes('relación de aspirantes')
    ||!text.includes('retribuciones serán las correspondientes al nivel C')
    ||!text.includes('título de bachiller, formación profesional de segundo grado equivalente')
    ||!text.includes('demandantes de empleo o mejora de empleo')
    ||!text.includes('hasta las 13:00 horas del día 31 de enero de 2025')
    ||!text.includes('TEMARIO Tema 1') ||!text.includes('Tema 14')
    ||!correction.includes('Tema 10.- Ley 7/1985, 2 de abril, Reguladora de las Bases del Régimen Local.')
    ||!correction.includes('se ha añadido el texto “capítulo I”, cuando no debía figurar'))
    throw new Error('Los Arcoseko 2025eko deialdia edo 10. gaiaren zuzenketa berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'oficial-administrativo');
  call.title='Relación temporal de oficial administrativo/a · 2025';
  call.organization='Ayuntamiento de Los Arcos';call.location='Los Arcos';call.province='Navarra';
  call.category='Administración';call.group='C';call.places=null;
  call.educationText='Bachiller, Formación Profesional de segundo grado o equivalente.';
  call.acceptedQualifications=['bachiller','fp-superior'];
  call.requirements=[call.educationText,'Inscripción como demandante de empleo o mejora de empleo al cierre del plazo.'];
  call.deadline='2025-01-31';call.status='Cerrada';
  call.description='Relación de aspirantes para contrataciones temporales de oficial administrativo de nivel C. Solicitudes hasta las 13:00 del 31/01/2025; plazo cerrado. Las bases incluyen 14 temas y la resolución 37/2025 elimina «Capítulo I» del tema 10. No se publica un número de plazas fijas ni se ha comprobado la vigencia actual de la lista.';
  call.topics=[
    'Ley Foral 6/1990 de la Administración Local de Navarra: organización, funcionamiento, bienes, actividades y recursos.',
    'Ley Foral 2/1995 de Haciendas Locales de Navarra: recursos, impuestos, presupuesto y gasto público.',
    'Ley 39/2015: interesados, actividad administrativa y actos administrativos.',
    'Ley 39/2015: procedimiento administrativo común y revisión de actos.',
    'Estatuto del Personal al servicio de las Administraciones Públicas de Navarra.',
    'Ley 40/2015: potestad sancionadora, responsabilidad patrimonial y funcionamiento electrónico.',
    'Ley Foral 12/2006: Registro de la Riqueza Territorial y Catastros de Navarra.',
    'Decreto Foral Legislativo 1/2017: intervención en la edificación, usos del suelo y disciplina urbanística.',
    'Ley Foral 5/2018 de Transparencia: disposiciones generales.',
    'Ley 7/1985, Reguladora de las Bases del Régimen Local.',
    'Ley Foral 17/2020: actividades clasificadas y disciplina ambiental.',
    'Ley Foral 2/2018 de Contratos Públicos.',
    'Destreza lingüística: ortografía y gramática españolas.',
    'Herramientas informáticas: Word, Excel y Access (2016).',
  ];
  call.syllabusUrl=BASES;
  call.sourceHash=hash(basesHash+correctionHash+hash(page));
  call.documents=[
    {title:'Bases firmadas y temario, 21/01/2025',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'Resolución 37/2025: corrección del tema 10',url:CORRECTION,kind:'temario',checkedAt:now,sha256:correctionHash},
  ];
  return callSchema.parse(call);
}

export async function scrapeLosArcosAdminPool2025(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  const correction=await pdfText(client,CORRECTION);
  return [parseLosArcosAdminPool2025(page,bases.text,bases.sha256,correction.text,correction.sha256,now)];
}
