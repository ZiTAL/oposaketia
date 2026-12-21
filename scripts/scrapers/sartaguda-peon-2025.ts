import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='sartaguda-peon-2025';
export const NOTICE='https://sartaguda.net/bando-municipal-oferta-publica-de-empleo/';
export const BANDO='https://sartaguda.s3.eu-west-3.amazonaws.com/wp-content/uploads/2025/02/19130726/20250218_Otros_BANDO-2_page-0001.jpg';
const BANDO_HASH='132299204d547c6910a0f357c3cc107677c5d50baa389cf440345ebfc469d55c';

export function parseSartagudaPeon2025(html:string,bandoHash:string,now:string):Call{
  const $=load(html);
  const article=clean($('body').text());
  if(clean($('h1').first().text())!=='BANDO MUNICIPAL – OFERTA PÚBLICA DE EMPLEO'
    ||!article.includes('El Ayuntamiento de Sartaguda informa de la apertura de un proceso de contratación temporal para cubrir un puesto de Peón de Servicios Múltiples')
    ||!article.includes('Duración: 12 meses')
    ||!article.includes('hasta el 26 de febrero de 2025 a las 14:00 horas')
    ||!html.includes(BANDO)
    ||bandoHash!==BANDO_HASH)
    throw new Error('Sartagudako 2025eko udal bandoa berrikusi behar da');
  const call=baseCall(SOURCE,NOTICE,now,'Navarra');
  call.id=stableId(SOURCE,'peon-servicios-multiples');
  call.title='Peón de Servicios Múltiples · contratación temporal';
  call.organization='Ayuntamiento de Sartaguda';
  call.location='Sartaguda';call.province='Navarra';
  call.category='Servicios';call.places=1;
  call.educationText='El bando no especifica una titulación académica.';
  call.acceptedQualifications=[];
  call.requirements=['Estar en situación de desempleo.','Inscribirse como demandante de empleo en la ocupación de Peón de Servicios Múltiples en la oficina del Servicio Navarro de Empleo de Lodosa.'];
  call.deadline='2025-02-26';call.status='Cerrada';
  call.description='Contratación temporal a jornada completa durante 12 meses. El bando municipal firmado el 18/02/2025 fija la inscripción antes de las 14:00 del 26/02/2025. No publica temario. Esta ficha histórica cubre solo este puesto, no el resto del empleo municipal.';
  call.documents=[{title:'Ayuntamiento de Sartaguda · bando de empleo público de 18/02/2025',url:BANDO,kind:'guia',checkedAt:now,sha256:BANDO_HASH}];
  call.sourceHash=hash(html);
  return callSchema.parse(call);
}

export async function scrapeSartagudaPeon2025(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(NOTICE);
  const image=await client.get(BANDO);
  if(!/image\/jpeg/i.test(image.type)||!image.body.subarray(0,3).equals(Buffer.from([0xff,0xd8,0xff])))throw new Error('Sartagudako bandoaren irudi mota aldatu da');
  return [parseSartagudaPeon2025(html,hash(image.body),now)];
}
