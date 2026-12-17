import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='beizama-secretary-2018';
export const PAGE='https://www.beizama.eus/eu/lan-eskaintzak';
export const BASES='https://www.beizama.eus/documents/72984/73647/Idazkaritzalanpostua-2018.pdf/da0ed3fe-4a61-9138-9248-15c33448ba27';
const BASES_HASH='e0793e1ca84b2d5bc167b6ef708415bf6f64e639835475557a01f055db7e8d57';

export function parseBeizamaSecretary2018(html:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(html);
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const page=clean($('body').text());
  const bases=clean(basesText);
  if(!linked||!page.includes('2018/03/27')||!page.includes('Albiztur eta Beizama udalerriek osatzen duten udal elkarteko Idazkaritza lanposturako deialdia')
    ||basesHash!==BASES_HASH
    ||!bases.includes('AGRUPACIÓN MUNICIPIOS ALBIZTUR-BEIZAMA')
    ||!bases.includes('cobertura temporal, mediante nombramiento interino')
    ||!bases.includes('mediante el sistema de concurso-oposición')
    ||!bases.includes('Grupo de clasificación: A1')
    ||!bases.includes('título universitario de licenciatura o grado')
    ||!bases.includes('Perfil lingüístico: 4, preceptivo')
    ||!bases.includes('TEMARIO'))
    throw new Error('Beizamako 2018ko Idazkaritza deialdia berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'albiztur-beizama-secretary-intervention-2018');
  call.title='Secretaría-Intervención de Albiztur y Beizama · interinidad 2018';
  call.organization='Agrupación de municipios Albiztur-Beizama';
  call.location='Albiztur y Beizama';call.province='Gipuzkoa';
  call.category='Administración';call.group='A1';call.places=1;
  call.educationText='Título universitario de licenciatura o grado exigido para el subgrupo A1.';
  call.acceptedQualifications=['grado'];
  call.language={name:'euskera',level:'C2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 4 preceptivo; las bases prevén aplicar el perfil 3 sólo si ninguna persona aspirante acredita el perfil 4.'];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;call.topics=[];
  call.description='Convocatoria histórica de una plaza interina de Secretaría-Intervención compartida por Albiztur y Beizama mediante concurso-oposición. El BOG 61/2018 contiene bases y temario. El plazo era de diez días hábiles desde su publicación; no se calcula un cierre absoluto. El perfil 4 es preceptivo, con la excepción condicional de perfil 3 descrita en las bases. La ficha no acredita vigencia de la bolsa ni vacantes actuales y sólo cubre este proceso.';
  call.documents=[{title:'BOG 61/2018 · convocatoria, bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeBeizamaSecretary2018(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseBeizamaSecretary2018(html,bases.text,bases.sha256,now)];
}
