import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='larrabetzu-services-2018';
export const LARRABETZU_LIST='https://www.larrabetzu.eus/es-ES/Servicios/Empleo/Paginas/default.aspx';
export const LARRABETZU_CALL='https://www.larrabetzu.eus/es-ES/Servicios/Empleo/Paginas/ConvocatoriadeBolsadeTrabajodeOperariodeServiciosMultiples.aspx';
export const LARRABETZU_BASES='https://www.larrabetzu.eus/es-ES/Servicios/Empleo/2018_Operario_Servicios_Multiples/Bolsa%20de%20Trabajo%20Operario%20de%20Servicios%20Multiples%20II-2076_cas.pdf';
export const LARRABETZU_SUSPENSION='https://www.larrabetzu.eus/es-ES/Servicios/Empleo/2018_Operario_Servicios_Multiples/lan%20poltsa%20prozedura%20gelditu.pdf';
const BASES_SHA256='9c184c569668cffeac9559b2efc88800cc6df89ba95351eb2d7a9330eed637cb';
const SUSPENSION_SHA256='4b8435193c6c6e38e104f3289075462f3d839d6e23685a529e3b2fae5c4ad1b1';

function linked(html:string,base:string,target:string,label:RegExp){
  const $=load(html);
  return $('a[href]').toArray().some(node=>{
    const href=$(node).attr('href');
    return !!href && new URL(href,base).href===target && label.test(clean($(node).text()+' '+($(node).find('img').attr('alt')??'')));
  });
}

export function parseLarrabetzuServices2018(listHtml:string,callHtml:string,bases:Buffer,suspension:Buffer,now:string):Call{
  const basesHash=hash(bases),suspensionHash=hash(suspension);
  if(!linked(listHtml,LARRABETZU_LIST,LARRABETZU_CALL,/Operario de Servicios Múltiples/i)
    ||!linked(callHtml,LARRABETZU_CALL,LARRABETZU_BASES,/Anuncio BOB/i)
    ||!linked(callHtml,LARRABETZU_CALL,LARRABETZU_SUSPENSION,/Suspensión del proceso selectivo/i)
    ||!bases.subarray(0,5).equals(Buffer.from('%PDF-'))||!suspension.subarray(0,5).equals(Buffer.from('%PDF-'))
    ||basesHash!==BASES_SHA256||suspensionHash!==SUSPENSION_SHA256)
    throw new Error('Larrabetzuko 2018ko zerbitzu orokorretako lan-poltsaren agiriak berrikusi behar dira');

  const call=baseCall(SOURCE,LARRABETZU_CALL,now,'Euskadi');
  call.id=stableId(SOURCE,'operarios-servicios-multiples-2018');
  call.title='Operarios/as de servicios múltiples · bolsa de trabajo 2018';
  call.organization='Ayuntamiento de Larrabetzu';call.location='Larrabetzu';call.province='Bizkaia';
  call.category='Servicios';call.places=null;
  call.educationText='Consultar los requisitos en las bases oficiales escaneadas.';
  call.acceptedQualifications=[];call.language=null;call.languageStatus='unknown';call.requirements=[];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Convocatoria histórica de 2018 para crear una bolsa de operarios de servicios múltiples. El BOB 90/2018 publica las bases. Un aviso municipal de 4/12/2018 suspendió el proceso por deficiencias en la composición del tribunal y canceló el examen del 11/12/2018. No se verificó la reanudación, constitución ni vigencia de la bolsa. Los PDF son imágenes escaneadas; no se extraen requisitos, fecha límite ni temario automáticamente. Esta fuente no acredita vacantes actuales ni cubre otros procesos municipales.';
  call.documents=[
    {title:'BOB 90/2018 · convocatoria y bases (II-2076)',url:LARRABETZU_BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'Aviso municipal de suspensión · 4/12/2018',url:LARRABETZU_SUSPENSION,kind:'guia',checkedAt:now,sha256:suspensionHash},
  ];
  call.sourceHash=hash(basesHash+suspensionHash);
  return callSchema.parse(call);
}

export async function scrapeLarrabetzuServices2018(client:OfficialClient,now:string):Promise<Call[]>{
  const list=await client.text(LARRABETZU_LIST);
  const page=await client.text(LARRABETZU_CALL);
  const bases=await client.get(LARRABETZU_BASES);
  const suspension=await client.get(LARRABETZU_SUSPENSION);
  return [parseLarrabetzuServices2018(list,page,bases.body,suspension.body,now)];
}
