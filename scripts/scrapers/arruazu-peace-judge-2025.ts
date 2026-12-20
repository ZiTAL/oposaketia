import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='arruazu-peace-judge-2025';
export const NOTICE='https://bon.navarra.es/es/anuncio/-/texto/2025/74/10';

export function parseArruazuPeaceJudge2025(html:string,now:string):Call{
  const $=load(html);
  const text=clean($('body').text());
  if(clean($('p.a-denominacion').first().text())!=='ARRUAZU'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 74 - 14 de abril de 2025')
    ||!text.includes('Vacante de juez de paz sustituto')
    ||!text.includes('Ayuntamiento de Arruazu anuncia vacante para la provisión del cargo de Juez de Paz sustituto de este municipio')
    ||!text.includes('plazo de quince días hábiles')
    ||!text.includes('personas que reuniendo las condiciones legales estén interesadas en su elección')
    ||!text.includes('Código del anuncio: L2504832'))
    throw new Error('Arruazu: revisar el anuncio del juez de paz sustituto de 2025');

  const call=baseCall(SOURCE,NOTICE,now,'Navarra');
  call.id=stableId(SOURCE,'2025-74-10');
  call.title='Juez de Paz sustituto · elección 2025';
  call.organization='Ayuntamiento de Arruazu';call.location='Arruazu';call.province='Navarra';
  call.category='Servicios';call.group='Sin clasificar';call.places=1;
  call.educationText='El anuncio no especifica una titulación; remite a las condiciones legales.';
  call.acceptedQualifications=[];call.language=null;call.languageStatus='unknown';
  call.requirements=['Reunir las condiciones legales para la elección como Juez de Paz sustituto, según el anuncio.'];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Convocatoria histórica para elegir Juez de Paz sustituto. Es un cargo judicial, no una plaza funcionarial municipal ni una oposición. El BON 74/2025 abrió quince días hábiles desde su publicación el 14/04/2025; no se calcula un último día absoluto. El anuncio no adjunta bases separadas ni temario. No acredita vacantes actuales ni cubre otros avisos municipales.';
  call.documents=[{title:'BON 74/2025 · anuncio L2504832',url:NOTICE,kind:'bases',checkedAt:now,sha256:hash(html)}];
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeArruazuPeaceJudge2025(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseArruazuPeaceJudge2025(await client.text(NOTICE),now)];
}
