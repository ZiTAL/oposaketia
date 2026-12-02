import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='monteagudo-services-2026';
export const PAGE='https://ayuntamiento.monteagudo.es/2026/05/13/calibus-lista-definitiva-contratacion-temporal-intervencion-2/';
export const BASES='https://ayuntamiento.monteagudo.es/wp-content/uploads/2026/05/Bases-Empleado-2026.pdf';
const BASES_HASH='5ca7dab17ae22e22308f861346a1011478829a7b17414115dcb7dd8fd7f96ea2';

export function parseMonteagudoServices2026(html:string,basesText:string,basesHash:string,now:string):Call{
  const $=load(html);
  const article=$('a[href]').filter((_,element)=>$(element).attr('href')===BASES).first().parent().parent();
  const pageText=clean(article.text());
  const bases=clean(basesText);
  if(!article.length||!pageText.includes('DOS PERSONAS CON FUNCIONES DE AUXILIAR-PEÓN DE SERVICIOS MÚLTIPLES')
    ||!pageText.includes('DOTACIONES PÚBLICAS DE MONTEAGUDO')||basesHash!==BASES_HASH
    ||!bases.includes('CONTRATACIÓN DE FORMA TEMPORAL DE DOS')
    ||!bases.includes('contratados temporalmente por el Ayuntamiento de Monteagudo')
    ||!bases.includes('Disponer del permiso de circulación B en vigor')
    ||!bases.includes('hasta el 1 de junio de 2026 a las 13.45 h.'))
    throw new Error('Monteagudoko 2026ko zerbitzu anitzeko deialdia edo oinarriak aldatu dira');
  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'2026-auxiliar-peon-dos');
  call.title='Auxiliar-peón de servicios múltiples · contratación temporal';
  call.organization='Ayuntamiento de Monteagudo';call.location='Monteagudo';call.province='Navarra';
  call.category='Servicios';call.group='E';call.places=2;
  call.educationText='Las bases no especifican una titulación académica mínima.';
  call.acceptedQualifications=[];
  call.requirements=['Inscripción como demandante de empleo en la categoría de peón de servicios múltiples en Monteagudo, Barillas, Tulebras, Cascante o Ablitas.','Permiso de conducción B en vigor.'];
  call.deadline='2026-06-01';call.status='Cerrada';
  call.description='Contratación temporal de dos personas durante tres meses para la mejora de dotaciones públicas municipales. Selección mediante prueba práctica, con posible entrevista. Las bases limitan la captación inicial al Servicio Navarro de Empleo; el plazo de solicitudes terminó el 1 de junio de 2026 a las 13:45. No se publica un temario.';
  call.sourceHash=hash(html+BASES_HASH);
  call.documents=[{title:'Bases firmadas · auxiliar-peón de servicios múltiples 2026',url:BASES,kind:'bases',checkedAt:now,sha256:BASES_HASH}];
  return callSchema.parse(call);
}

export async function scrapeMonteagudoServices2026(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(PAGE),bases=await pdfText(client,BASES);
  return [parseMonteagudoServices2026(html,bases.text,bases.sha256,now)];
}
