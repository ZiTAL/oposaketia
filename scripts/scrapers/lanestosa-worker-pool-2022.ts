import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='lanestosa-worker-pool-2022';
export const PAGE='https://www.lanestosa.eus/es-ES/Noticias/Paginas/20220506-bolsa-de-trabajo-para-la-contratacion-de-personal-laboral-temporal-por-el-ayuntamiento-de-lanestosa.aspx';
export const BASES='https://www.lanestosa.eus/es-ES/Noticias/Documents/20220506-bases-proceso-seleccion.pdf';
const BASES_HASH='ac573863af30fdee1b959fd513d11a2ef8198a3ab445b79d5a621e3f836a03ed';

export function parseLanestosaWorkerPool2022(page:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(page);
  const body=clean($('body').text());
  const links=new Set($('a[href]').toArray().map(a=>new URL($(a).attr('href')!,PAGE).href));
  const bases=clean(basesText);
  if(!body.includes('06/05/2022')||!body.includes('Ayuntamiento de Lanestosa')
    ||!body.includes('creación de bolsa de trabajo')||!links.has(BASES)
    ||basesHash!==BASES_HASH
    ||!bases.includes('contrato laboral temporal de un trabajador')
    ||!bases.includes('Reparación del empedrado de las calles')
    ||!bases.includes('Limpieza de sendas en temporada primavera-verano')
    ||!bases.includes('plazo de 10 días naturales')
    ||!bases.includes('Disponer de carnet de conducir tipo B.'))
    throw new Error('Lanestosako 2022ko aldi baterako langileen oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'worker-pool-2022');
  call.title='Operario/a de mantenimiento y limpieza · bolsa temporal 2022';
  call.organization='Ayuntamiento de Lanestosa';
  call.location='Lanestosa';call.province='Bizkaia';
  call.category='Servicios';call.group='Sin clasificar';call.places=1;
  call.educationText='Las bases no exigen una titulación académica concreta.';
  call.acceptedQualifications=[];
  call.requirements=['Tener 18 años cumplidos antes del fin del plazo y no haber alcanzado la edad de jubilación forzosa.','Consultar en las bases los restantes requisitos generales de acceso.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Convocatoria municipal histórica de 2022 para un contrato laboral temporal y creación de una bolsa, mediante concurso de méritos, para reparar empedrados, limpiar sendas y atender tareas urgentes semejantes. Las bases fijan diez días naturales desde el anuncio en el tablón y la sede, sin fecha absoluta verificada. El permiso B, la experiencia y la formación se valoran como méritos; no se convierten en requisitos. No hay temario de examen. El contrato previsto terminaba el 30 de noviembre de 2022; no se presupone vigencia actual de la bolsa ni cobertura de otras convocatorias.';
  call.documents=[{title:'Bases del proceso de selección y bolsa temporal de 2022',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=basesHash;
  return callSchema.parse(call);
}

export async function scrapeLanestosaWorkerPool2022(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseLanestosaWorkerPool2022(page,bases.text,bases.sha256,now)];
}
