import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='irun-police-2026';
export const INDEX='https://www.irun.org/eu/egoitza/iragarkiak-enplegua-oposizioak/langileen-aukeraketa';
export const NOTICE='https://www.euskadi.eus/web01-bopv/es/bopv2/datos/2026/10/2604557a.shtml';
export const BASES='https://www.euskadi.eus/web01-bopv/es/bopv2/datos/2026/10/2604557a.pdf';

export function parseIrunPolice2026(indexHtml:string,noticeHtml:string,now:string):Call{
  const index=load(indexHtml),notice=load(noticeHtml);
  const listing=index('li.cerrada > a').toArray().filter(node=>{
    const link=index(node);
    return clean(link.text())==='CONVOCATORIA DE CUERPOS DE POLICIA DEL PAIS VASCO (7 AGENTES DE POLICIA LOCAL EN IRUN)'
      &&link.attr('href')?.includes('ide=5889');
  });
  const text=clean(notice('body').text());
  if(listing.length!==1
    ||!text.includes('N.º 207, jueves 29 de octubre de 2026')
    ||!text.includes('4557')
    ||!text.includes('Irun.')
    ||!text.includes('Estar en posesión del título de Bachiller o equivalente')
    ||!text.includes('El plazo de presentación de solicitudes será de 20 días hábiles')
    ||!text.includes('La determinación de los contenidos se realizará de acuerdo a lo recogido en programa que se adjunta como Anexo II'))
    throw new Error('Irungo 2026ko polizia deialdiaren iturriak berrikusi behar dira');

  const call=baseCall(SOURCE,NOTICE,now,'Euskadi');
  call.id=stableId(SOURCE,'bopv-2026-4557-irun');
  call.title='Agente de Policía Local · 7 plazas, concurso-oposición libre 2026';
  call.organization='Ayuntamiento de Irun';
  call.location='Irun';call.province='Gipuzkoa';
  call.category='Servicios';call.group='C1';call.places=7;
  call.educationText='Título de Bachiller o equivalente, o cualquier otro de nivel superior.';
  call.acceptedQualifications=['bachiller'];
  call.requirements=[call.educationText,'Nacionalidad española y los demás requisitos de la base segunda.','Permiso B al cierre del plazo de solicitudes; permiso A2 antes de la fecha de adjudicación de plazas señalada por el tribunal.','Para las cuatro plazas con fecha de preceptividad vencida, perfil lingüístico 2 de euskera (B2) o superar la prueba de acreditación del proceso.'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;
  call.description='Siete plazas de Policía Local de Irun dentro de la convocatoria conjunta de la Academia Vasca de Policía y Emergencias (BOPV 207/2026, anuncio 4557). El PDF oficial, verificado en la revisión, distribuye cuatro plazas con perfil lingüístico 2 de euskera con fecha de preceptividad vencida y tres sin fecha vencida. Su anexo 2 publica 54 temas; consultar el PDF para el texto íntegro. El plazo era de 20 días hábiles desde el día siguiente a la publicación del 29 de octubre de 2026 y figura cerrado en la lista municipal; no se calcula un último día absoluto. El robots.txt de Euskadi no permite que el conector vuelva a leer el PDF, por lo que comprueba el anuncio HTML y la lista municipal. Esta ficha no cubre los otros municipios de la convocatoria ni otros procesos de Irun.';
  call.documents=[
    {title:'BOPV 207/2026, anuncio 4557 · convocatoria y bases en HTML',url:NOTICE,kind:'bases',checkedAt:now,sha256:hash(noticeHtml)},
    {title:'BOPV 207/2026, anuncio 4557 · PDF oficial con anexos',url:BASES,kind:'temario',checkedAt:now,sha256:null},
  ];
  call.sourceHash=hash(indexHtml+noticeHtml);
  return callSchema.parse(call);
}

export async function scrapeIrunPolice2026(client:OfficialClient,now:string):Promise<Call[]>{
  const index=await client.text(INDEX);
  const notice=await client.text(NOTICE);
  return [parseIrunPolice2026(index,notice,now)];
}
