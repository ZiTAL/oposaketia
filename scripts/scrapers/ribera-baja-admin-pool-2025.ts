import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='ribera-baja-admin-pool-2025';
export const PAGE='https://www.riberabaja.eus/bolsa-de-empleo-de-auxiliar-administrativo/';
export const BASES='https://www.riberabaja.eus/wp-content/uploads/2025/11/1_Bases-convocatoria-bolsa-AUXILIAR-ADMINISTRATIVO-RIBERA-BAJA.pdf';
export const NOTICE='https://www.araba.eus/BOTHA/Boletines/2025/129/2025_129_03269_C.pdf';
const BASES_HASH='7024a9344544220c48925dc91c7ffaaa443a87e1954b0f1b72c588946a90cb51';
const NOTICE_HASH='c5883c5a6d727a94f50ac46fdc3da9b00ee10a682a38c0476494be37dda1c4c1';

export function parseRiberaBajaAdminPool2025(pageHtml:string,basesText:string,basesHash:string,noticeText:string,noticeHash:string,now:string):Call{
  const $=load(pageHtml);
  const links=new Set($('a[href]').map((_,element)=>new URL($(element).attr('href')!,PAGE).href).get());
  const page=clean($('body').text());
  const bases=clean(basesText);
  const notice=clean(noticeText);
  if(basesHash!==BASES_HASH||noticeHash!==NOTICE_HASH||!links.has(BASES)
    ||!page.includes('Bolsa de Empleo de Auxiliar Administrativo')
    ||!bases.includes('Bases de convocatoria para la creación de una bolsa de trabajo')
    ||!bases.includes('Estar en posesión del título de graduado en educación secundaria obligatoria o equivalente')
    ||!bases.includes('el concurso de méritos')
    ||!bases.includes('Perfil lingüístico: 2 (B2 simétrico)')
    ||!notice.includes('2025-03269')||!notice.includes('AYUNTAMIENTO DE RIBERA BAJA'))
    throw new Error('Ribera Baja: revisar la bolsa auxiliar administrativa de 2025');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'auxiliar-administrativo-2025');
  call.title='Auxiliar administrativo/a · bolsa temporal 2025';
  call.organization='Ayuntamiento de Ribera Baja';
  call.location='Ribera Baja/Erriberabeitia';call.province='Araba / Álava';
  call.category='Administración';call.group='C2';call.places=null;
  call.educationText='Graduado en Educación Secundaria Obligatoria o equivalente; las bases también enumeran Graduado Escolar, Bachiller Elemental o FP de primer grado o equivalente.';
  call.acceptedQualifications=['eso'];
  call.requirements=['Titulación indicada en la base 6.1.','El perfil lingüístico 2 (B2) acreditado se exige para ser llamado a puestos con fecha de preceptividad vencida; la bolsa también admite candidaturas para puestos sin esa fecha.'];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Bolsa temporal de auxiliar administrativo/a por concurso de méritos. El anexo I describe dos puestos C2 de referencia, uno con PL2 preceptivo y otro sin fecha de preceptividad; la bolsa no garantiza dos contrataciones. El BOTHA de 12/11/2025 da diez días hábiles desde el día siguiente para solicitar; el plazo está cerrado y no se calcula fecha absoluta. No hay examen ni temario. Esta fuente cubre sólo esta convocatoria histórica, no otros procesos municipales ni vacantes actuales.';
  call.documents=[
    {title:'Ayuntamiento de Ribera Baja · bases de la bolsa auxiliar administrativa',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOTHA 129/2025, anuncio 2025-03269',url:NOTICE,kind:'bases',checkedAt:now,sha256:noticeHash},
  ];
  call.sourceHash=hash(pageHtml+basesHash+noticeHash);
  return callSchema.parse(call);
}

export async function scrapeRiberaBajaAdminPool2025(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  const notice=await pdfText(client,NOTICE);
  return [parseRiberaBajaAdminPool2025(page,bases.text,bases.sha256,notice.text,notice.sha256,now)];
}
