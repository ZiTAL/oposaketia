import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='arroniz-music-2025';
export const BON='https://bon.navarra.es/es/anuncio/-/texto/2025/40/20';
export const BOARD='https://www.arroniz.org/es/ayuntamiento/tablon-de-anuncios.html?page=5';
export const BASES='https://www.arroniz.org/documents/271_PUBLICACION+WEB+CONVOCATORIA.pdf';
export const BASES_SHA256='f7cbca5533d110d5dceb28503365391b4017a5176c4d09d7c2ea23a0f3066518';

export function parseArronizMusic2025(bonHtml:string,boardHtml:string,basesText:string,basesHash:string,now:string):Call{
  const bon=load(bonHtml),board=load(boardHtml);
  const bonText=clean(bon('body').text()),pdf=clean(basesText);
  const boardNotice=board('a[href]').filter((_,node)=>new URL(board(node).attr('href')!,BOARD).href===BASES
    &&clean(board(node).text()).includes('Convocatoria contratación temporal de docentes de música'));
  if(clean(bon('p.a-denominacion').first().text())!=='ARRÓNIZ'
    ||!bonText.includes('Convocatoria de pruebas selectivas para elaboración de listas de contratación temporal de Docentes de Música en las especialidades de Saxofón, Percusión, Guitarra y Canto')
    ||!bonHtml.includes('271_PUBLICACION+WEB+CONVOCATORIA.pdf')
    ||boardNotice.length!==1
    ||basesHash!==BASES_SHA256
    ||!pdf.includes('AYUNTAMIENTO DE ARRÓNIZ')
    ||!pdf.includes('BASES REGULADORAS')
    ||!pdf.includes('saxofón, percusión, guitarra y canto con destino a la escuela de música de Arróniz')
    ||!pdf.includes('El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente')
    ||!pdf.includes('contrato laboral de duración temporal y a tiempo parcial'))
    throw new Error('Arróniz 2025 music call or official bases need review');

  const call=baseCall(SOURCE,BON,now,'Navarra');
  call.id=stableId(SOURCE,'2025-40-20');
  call.title='Docentes de música · listas de contratación temporal (saxofón, percusión, guitarra y canto)';
  call.organization='Ayuntamiento de Arróniz';call.location='Arróniz';call.province='Navarra';
  call.category='Educación';call.group='B';call.places=null;
  call.educationText='Las bases remiten a un cuadro de titulaciones por especialidad que no figura en el PDF publicado; consultar al Ayuntamiento.';
  call.acceptedQualifications=[];call.requirements=[];
  call.language=null;call.languageStatus='unknown';call.topics=[];call.syllabusUrl=null;
  call.deadline=null;call.status='Cerrada';
  call.description='Convocatoria de 2025 para formar listas de contratación temporal en cuatro especialidades de la Escuela de Música de Arróniz. Las bases prevén contratos a tiempo parcial según las necesidades del servicio y quince días naturales de solicitudes desde la publicación de las bases en el BON; el anuncio BON enlaza las bases municipales. No se calcula una fecha límite absoluta. El PDF menciona un cuadro de titulaciones por especialidad, pero su anexo I es un modelo de solicitud y no contiene ese cuadro. No publica temario. Proceso histórico; no se ha verificado la vigencia actual de las listas.';
  call.documents=[
    {title:'BON 40/2025 · anuncio de convocatoria',url:BON,kind:'bases',checkedAt:now,sha256:hash(bonHtml)},
    {title:'Ayuntamiento de Arróniz · bases de docentes de música',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
  ];
  call.sourceHash=hash(bonHtml+boardHtml+basesHash);
  return callSchema.parse(call);
}

export async function scrapeArronizMusic2025(client:OfficialClient,now:string):Promise<Call[]>{
  const bonHtml=await client.text(BON),boardHtml=await client.text(BOARD),bases=await pdfText(client,BASES);
  return [parseArronizMusic2025(bonHtml,boardHtml,bases.text,bases.sha256,now)];
}
