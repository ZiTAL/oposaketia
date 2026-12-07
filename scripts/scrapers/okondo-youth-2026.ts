import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='okondo-youth-2026';
export const NOTICE='https://okondokoudala.eus/documents/d/okondo/bando-jovenes-1-pdf';
const NOTICE_HASH='61c26de1c3154683227ecc819909b79aa43294fd02f3ce4dcce03f1ab3f460a7';

export function parseOkondoYouth2026(noticeText:string,noticeHash:string,now:string):Call[]{
  const notice=clean(noticeText);
  if(noticeHash!==NOTICE_HASH
    ||!notice.includes('PLAN DE CONTRATACIÓN LOCAL PARA JÓVENES')
    ||!notice.includes('contratación de 3 personas para trabajos de mantenimiento y mejora')
    ||!notice.includes('parque y jardines (jardinera/o)')
    ||!notice.includes('1 persona de apoyo a oficinas municipales (auxiliar administrativa/o)')
    ||!notice.includes('mayores de 16 años y menores de 30 años')
    ||!notice.includes('ciclo formativo de grado medio, superior o bachillerato')
    ||!notice.includes('El plazo finaliza el 25 de noviembre')
    ||!notice.includes('Okondo, 13 de noviembre de 2026'))
    throw new Error('Okondoko 2026ko gazte kontratazioen bandoa berrikusi behar da');

  return [
    {key:'gardener',title:'Jardinera/o · plan de contratación local para jóvenes',places:3,category:'Servicios' as const,detail:'Trabajos de mantenimiento y mejora del entorno urbano, parque y jardines.'},
    {key:'office',title:'Auxiliar administrativa/o · plan de contratación local para jóvenes',places:1,category:'Administración' as const,detail:'Apoyo a oficinas municipales.'},
  ].map(post=>{
    const call=baseCall(SOURCE,NOTICE,now,'Euskadi');
    call.id=stableId(SOURCE,post.key);
    call.title=post.title;call.organization='Ayuntamiento de Okondo';
    call.location='Okondo';call.province='Araba / Álava';
    call.category=post.category;call.places=post.places;
    call.educationText='Ciclo formativo de grado medio, superior o bachillerato, según el bando municipal.';
    call.acceptedQualifications=['fp-medio','fp-superior','bachiller'];
    call.requirements=['Ser mayor de 16 años y menor de 30 años.','Tener un ciclo formativo de grado medio, superior o bachillerato, según el bando municipal.'];
    call.language=null;call.languageStatus='unknown';
    call.deadline='2026-11-25';call.status='Cerrada';
    call.description=`${post.detail} El Ayuntamiento remitió la oferta a Lanbide. El bando municipal fecha el aviso el 13/11/2026 y fija el fin del plazo el 25/11/2026. No publica temario de examen. Esta ficha cubre solo este plan histórico; no verifica el estado de las ofertas de Lanbide ni otros procesos municipales.`;
    call.documents=[{title:'Ayuntamiento de Okondo · bando del plan de contratación local para jóvenes',url:NOTICE,kind:'bases',checkedAt:now,sha256:noticeHash}];
    call.sourceHash=hash(noticeText);
    return callSchema.parse(call);
  });
}

export async function scrapeOkondoYouth2026(client:OfficialClient,now:string):Promise<Call[]>{
  const notice=await pdfText(client,NOTICE,false);
  return parseOkondoYouth2026(notice.text,notice.sha256,now);
}
