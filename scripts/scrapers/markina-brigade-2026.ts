import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='markina-brigade-2026';
export const BOARD='https://www.markina-xemein.eus/eu-ES/Udala/Iragarkitaula/Orriak/default.aspx';
export const MAY_BASES='https://www.markina-xemein.eus/eu-ES/Udala/Iragarkitaula/Documents/Udal%20brigadari%20atxikitako%20bost%20Peoi%20plaza%20lehiaketa-oposizio%20bidez%20jabetzan%20betetzeko%20hautaprobetarako%20deialdiaren%20oinarrien%20aldaketak%202026-05-04.pdf';
export const JUNE_BASES='https://www.markina-xemein.eus/eu-ES/Udala/Iragarkitaula/Documents/Akats%20zuzenketa%20-%20Udal%20Brigadari%20atxikitako%205%20Peoi%20plaza%20lehiaketa-oposizio%20bidez%20betetzeko%20hautaprobetarako%20deialdiaren%20oinarriak%202026-06-22.pdf';
const MAY_HASH='7e48bf920dd7a16af5a77266f7bd26d628401cbe5882d4365a0f029443adea92';
const JUNE_HASH='7a5e4a4964ef2b9fae0ba973952df6efc05f298264d070d2285ff352281122a0';

function linked(html:string,base:string,target:string) {
  const $=load(html);
  return $('a[href]').toArray().some(element=>new URL($(element).attr('href')!,base).href===target);
}

export function parseMarkinaBrigade2026(first:string,second:string,mayText:string,mayHash:string,juneText:string,juneHash:string,now:string):Call {
  const may=clean(mayText),june=clean(juneText);
  if(!linked(first,BOARD,JUNE_BASES)||!linked(second,BOARD+'?page=2',MAY_BASES)
    ||mayHash!==MAY_HASH||juneHash!==JUNE_HASH
    ||!may.includes('BAO-2026a081-(II-2132)')||!may.includes('GAI-ZERRENDA')
    ||!may.includes('5 peoi plaza')||!june.includes('BAO-2026a116-(II-3296)')
    ||!june.includes('Eskola Ziurtagiria')||!june.includes('Hizkuntza-eskakizuna:')
    ||!june.includes('Gidabaimena: B')) throw new Error('Markina-Xemeingo 2026ko brigadaren deialdia berrikusi behar da');

  const call=baseCall(SOURCE,BOARD,now,'Euskadi');
  call.id=stableId(SOURCE,'five-brigade-peon-posts-2026');
  call.title='Peón/a de la brigada municipal · cinco plazas';
  call.organization='Ayuntamiento de Markina-Xemein';call.location='Markina-Xemein';call.province='Bizkaia';
  call.category='Servicios';call.group='AP';call.places=5;
  call.educationText='Certificado de Escolaridad (Eskola Ziurtagiria).';
  call.acceptedQualifications=[];
  call.language={name:'euskera',level:'B1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 1 de euskera (B1), preceptivo; las bases prevén prueba para acreditarlo.','Permiso de conducir B.'];
  call.deadline=null;call.status='Pendiente de confirmar';
  call.syllabusUrl=MAY_BASES;
  call.description='Cinco plazas de personal laboral fijo, turno libre, por concurso-oposición. Las bases municipales del BOB 81/2026 incluyen un temario de diez temas; el BOB 116/2026 reproduce las bases con correcciones. El plazo de veinte días hábiles comienza tras la publicación del extracto en el BOE; no se verificó ese extracto ni una fecha absoluta de cierre. Estado de inscripción sin confirmar. Sólo se cubre esta convocatoria.';
  call.documents=[
    {title:'BOB 81/2026 · bases y temario',url:MAY_BASES,kind:'temario',checkedAt:now,sha256:mayHash},
    {title:'BOB 116/2026 · bases corregidas',url:JUNE_BASES,kind:'bases',checkedAt:now,sha256:juneHash},
  ];
  call.sourceHash=hash(mayHash+juneHash);
  return callSchema.parse(call);
}

export async function scrapeMarkinaBrigade2026(client:OfficialClient,now:string):Promise<Call[]> {
  const first=await client.text(BOARD);
  const second=await client.text(BOARD+'?page=2');
  const may=await pdfText(client,MAY_BASES);
  const june=await pdfText(client,JUNE_BASES);
  return [parseMarkinaBrigade2026(first,second,may.text,may.sha256,june.text,june.sha256,now)];
}
