import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='gaintza-peace-judge-2026';
export const PAGE='https://www.gaintza.eus/eu/lan-eskaintzak';
export const NOTICE='https://www.gaintza.eus/documents/3031282/44777730/BAKE_EPAILE/429660d0-d214-2af1-3cbd-ae5d507bfe59';
const NOTICE_HASH='fb5c4198e9730e2671872acefa12bbfc9d49fb876139a0a1cdee298e51f1d037';

export function parseGaintzaPeaceJudge2026(html:string,noticeText:string,noticeHash:string,now:string):Call {
  const $=load(html);
  const page=clean($('.portlet-body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===NOTICE);
  const notice=clean(noticeText);
  if(!linked||!page.includes('Lan eskaintza Bake Epailea eta Bake Epaile ordea')
    ||noticeHash!==NOTICE_HASH
    ||!notice.includes('AYUNTAMIENTO DE GAINTZA')
    ||!notice.includes('2026ko ekainaren 8a')
    ||!notice.includes('Juez de Paz y Juez de Paz sustituto')
    ||!notice.includes('se convoca la inscripción de los aspirantes')
    ||!notice.includes('quince días hábiles')
    ||!notice.includes('No se exige titulación específica alguna')
    ||!notice.includes('El cargo de Juez es por cuatro años'))
    throw new Error('Gaintza: revisar el anuncio del juez de paz de 2026');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'juez-de-paz-titular-y-sustituto-2026');
  call.title='Juez de Paz titular y sustituto · elección 2026';
  call.organization='Ayuntamiento de Gaintza';call.location='Gaintza';call.province='Gipuzkoa';
  call.category='Servicios';call.group='Sin clasificar';call.places=2;
  call.educationText='El anuncio no exige titulación específica.';
  call.acceptedQualifications=[];call.language=null;call.languageStatus='unknown';
  call.requirements=['Nacionalidad española y mayoría de edad.','Capacidad para la función judicial y pleno ejercicio de los derechos civiles.','Residencia en el municipio, salvo autorización del Tribunal Superior de Justicia.'];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Convocatoria histórica de inscripción para que el Pleno elija Juez de Paz titular y sustituto. Es un cargo judicial no profesional de cuatro años, no una plaza funcionarial municipal ni una oposición. El BOG 105/2026 abre quince días hábiles desde el día siguiente a su publicación el 08/06/2026; no se calcula un último día absoluto. El anexo contiene requisitos y compatibilidades, sin temario. No acredita vacantes actuales ni cubre otros avisos municipales.';
  call.documents=[{title:'BOG 105/2026 · anuncio y anexo de requisitos (GAO-I-2026-03475)',url:NOTICE,kind:'bases',checkedAt:now,sha256:noticeHash}];
  call.sourceHash=hash(noticeHash);
  return callSchema.parse(call);
}

export async function scrapeGaintzaPeaceJudge2026(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const notice=await pdfText(client,NOTICE);
  return [parseGaintzaPeaceJudge2026(html,notice.text,notice.sha256,now)];
}
