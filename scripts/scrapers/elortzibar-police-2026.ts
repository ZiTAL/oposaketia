import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='elortzibar-police-2026';
export const PAGE='https://noain.es/convocatoria-para-la-constitucion-en-colaboracion-con-el-servicio-navarro-de-empleo-y-a-traves-de-prueba-selectiva-de-una-lista-de-aspirantes-al-desempeno-mediante-contratacion-temporal-de-auxili/';
export const BASES='https://noain.es/wp-content/uploads/2026/11/20261125_Otros_CONVOCATORIA-AUXILIARES-POLICIA-2026.pdf';
const BASES_HASH='985ef6b35465fbe22bcc16d349097faafeb7582a2c6daeb3d218b5be6b1c99ad';

export function parseElortzibarPolice2026(html:string,basesText:string,basesHash:string,now:string):Call{
  const $=load(html),article=$('.caja-contenido').first(),page=clean(article.text()),bases=clean(basesText);
  const links=new Set(article.find('a[href]').toArray().map(element=>new URL($(element).attr('href')!,PAGE).href));
  if(!page.includes('auxiliares de policía local')
    ||!page.includes('Ayuntamiento del Valle de Elorz / Elortzibar')
    ||!page.includes('2026-1454')
    ||!links.has(BASES)
    ||basesHash!==BASES_HASH
    ||!bases.includes('AYUNTAMIENTO DEL VALLE DE ELORZ')
    ||!bases.toLocaleLowerCase().includes('contratación temporal, de auxiliares de policía local')
    ||!bases.includes('habilitación como Auxiliar de Policía Local')
    ||!bases.includes('antes de las 24 horas del día 10 de diciembre de 2026')
    ||!bases.includes('Temario Prueba teórica'))
    throw new Error('Elortzibarko 2026ko udaltzain laguntzaileen deialdia edo oinarriak aldatu dira');

  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'2026-1454-auxiliares-policia-local');
  call.title='Lista de auxiliares de policía local para contratación temporal';
  call.organization='Ayuntamiento del Valle de Elorz / Elortzibar';
  call.location='Valle de Elorz / Elortzibar';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=null;
  call.educationText='Las bases no especifican una titulación académica mínima; exigen habilitación como Auxiliar de Policía Local expedida por la Escuela de Seguridad y Emergencias de Navarra.';
  call.acceptedQualifications=[];
  call.requirements=['Habilitación como Auxiliar de Policía Local expedida por la Escuela de Seguridad y Emergencias de Navarra.'];
  call.language=null;call.languageStatus='unknown';
  call.deadline='2026-12-10';call.status='Abierta';
  call.description='Resolución de Alcaldía 2026-1454: lista para necesidades temporales del Ayuntamiento. Solicitudes hasta las 24:00 del 10/12/2026. La lista no determina un número de plazas vacantes.';
  call.topics=['Callejero de Noáin','Término municipal del Valle de Elorz: localidades, concejos, polígonos industriales e infraestructuras','Ordenanzas no fiscales municipales sobre conductas cívicas, espacios públicos y sanidad de animales','Ley Foral 23/2018, de policías de Navarra'];
  call.syllabusUrl=BASES;
  call.sourceHash=hash(html+BASES_HASH);
  call.documents=[{title:'Bases firmadas de la lista de auxiliares de policía local',url:BASES,kind:'bases',checkedAt:now,sha256:BASES_HASH}];
  return callSchema.parse(call);
}

export async function scrapeElortzibarPolice2026(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(PAGE),bases=await pdfText(client,BASES);
  return [parseElortzibarPolice2026(html,bases.text,bases.sha256,now)];
}
