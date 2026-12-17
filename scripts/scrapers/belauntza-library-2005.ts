import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='belauntza-library-2005';
const BOG='https://egoitza.gipuzkoa.eus/es/bog';
function notice(path:string) {
  const url=new URL(BOG);
  url.searchParams.set('p_p_id','BoletinOficial_WAR_LEEboletinOficialportlet');
  url.searchParams.set('p_p_lifecycle','0');
  url.searchParams.set('_BoletinOficial_WAR_LEEboletinOficialportlet_myaction','detalleAnuncio');
  url.searchParams.set('_BoletinOficial_WAR_LEEboletinOficialportlet_url',`https://ssl4.gipuzkoa.net/castell/bog/${path}`);
  return url.href;
}
export const BASES=notice('2005/01/03/c0411800.htm');
export const CORRECTION_1=notice('2005/01/25/c0500427.htm');
export const CORRECTION_2=notice('2005/02/04/c0500866.htm');
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2005-3624';

function article(html:string) {
  return clean(load(html)('.anuncioBog').text());
}

export function parseBelauntzaLibrary2005(basesHtml:string,correction1Html:string,correction2Html:string,boeHtml:string,now:string):Call {
  const bases=article(basesHtml),first=article(correction1Html),second=article(correction2Html);
  const boe=clean(load(boeHtml)('body').text());
  if(!bases.includes('AYUNTAMIENTO DE BELAUNTZA')
    ||!bases.includes('Número de vacantes: 1')
    ||!bases.includes('Grupo: B')
    ||!bases.includes('Perfil lingüístico: 4, preceptivo')
    ||!bases.includes('cualquier Diplomatura o Título Universitario de grado medio')
    ||!bases.includes('ANEXO I TEMARIO')
    ||!bases.includes('Tema 26.')
    ||!first.includes('Eskaerak Belauntzako Udaleko Alkateari zuzenduko zaizkio')
    ||!second.includes('Primer ejercicio: Obligatorio y eliminatorio')
    ||!second.includes('Este ejercicio se valorará de 0 a 20 puntos')
    ||!second.includes('dentro del plazo de 20 días naturales')
    ||!boe.includes('BOE-A-2005-3624')
    ||!boe.includes('una plaza de Bibliotecario y Dinamizador Cultural/Deportivo')
    ||!boe.includes('veinte días naturales'))
    throw new Error('Belauntza: revisar la convocatoria, las bases y sus correcciones de 2005');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'belauntza-library-cultural-sports-2005');
  call.title='Bibliotecario/a y dinamizador/a cultural/deportivo/a · concurso-oposición 2005';
  call.organization='Ayuntamiento de Belauntza';call.location='Belauntza';call.province='Gipuzkoa';
  call.category='Servicios';call.group='B (clasificación de 2005)';call.places=1;
  call.educationText='Cualquier diplomatura o título universitario de grado medio; las bases también admitían tres cursos completos y aprobados de una licenciatura.';
  call.acceptedQualifications=[];
  call.language={name:'euskera',level:'C2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 4 preceptivo; las bases prevén aceptar el perfil 3 sólo si ninguna persona aspirante acredita el 4.'];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;
  call.description='Convocatoria histórica de una plaza funcionarial a media jornada por concurso-oposición libre. El BOG 1/2005 publica las bases y el anexo I con temario; los BOG 15 y 23/2005 corrigen el destinatario de las solicitudes en euskera, la puntuación y los ejercicios, y el plazo para aportar documentos tras la selección. El BOE de 4 de marzo de 2005 abrió veinte días naturales de solicitudes desde el día siguiente. No se calcula una fecha final absoluta ni se infiere ninguna vacante actual. La ficha cubre sólo este proceso.';
  call.documents=[
    {title:'BOG 1/2005 · bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:hash(basesHtml)},
    {title:'BOG 15/2005 · corrección de bases',url:CORRECTION_1,kind:'bases',checkedAt:now,sha256:hash(correction1Html)},
    {title:'BOG 23/2005 · corrección de pruebas y documentación',url:CORRECTION_2,kind:'bases',checkedAt:now,sha256:hash(correction2Html)},
    {title:'BOE-A-2005-3624 · extracto y plazo',url:BOE,kind:'guia',checkedAt:now,sha256:hash(boeHtml)},
  ];
  call.sourceHash=hash(bases+first+second+boe);
  return callSchema.parse(call);
}

export async function scrapeBelauntzaLibrary2005(client:OfficialClient,now:string):Promise<Call[]> {
  const bases=await client.text(BASES);
  const first=await client.text(CORRECTION_1);
  const second=await client.text(CORRECTION_2);
  const boe=await client.text(BOE);
  return [parseBelauntzaLibrary2005(bases,first,second,boe,now)];
}
