import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='segura-multitask-2022';
export const PAGE='https://www.segura.eus/eu/lanpostuak-egonkortzeko-udal-prozesua-2023';
export const BASES='https://www.segura.eus/files/posts/2023/86fdf597ae2d85d436247cc8111127b1iragarkia-2022-12-30-gao-oinarri-espezifikoak-eginkizun-anitzeko-langilea-2-plazapdf.pdf';
export const GENERAL='https://www.segura.eus/files/posts/2023/a9e0f71a56ed1162a8ee489f53a450c0iragarkia-2022-12-30-gao-oinarri-orokorrakpdf.pdf';
const BASES_HASH='5e2f0a9e50af99151d69e795ebb707160735305adfdd62e4bddc70864f690a31';
const GENERAL_HASH='eaa73f38bb0ba6757f24406baba6d118336f4e7a77e37411ded69ceddec588ff';

export function parseSeguraMultitask2022(basesText:string,basesHash:string,generalText:string,generalHash:string,now:string):Call{
  const bases=clean(basesText),general=clean(generalText);
  if(basesHash!==BASES_HASH||generalHash!==GENERAL_HASH
    ||!bases.includes('AYUNTAMIENTO DE SEGURA')
    ||!bases.includes('TRABAJADOR/A MULTI TAREAS:')
    ||!bases.includes('Se convocan dos (2) plazas')
    ||!bases.includes('turno libre, de acuerdo con la siguiente distribución:')
    ||!bases.includes('Sistema de selección: Concurso.')
    ||!bases.includes('Título: Graduado escolar o equivalente.')
    ||!bases.includes('Perfil lingüístico: PL 2, preceptivo.')
    ||!general.includes('Deberán presentarse en el plazo de veinte (20)'))
    throw new Error('Segurako 2022ko eginkizun anitzeko langileen oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'multi-tareas-2-plazas-2022');
  call.title='Trabajador/a multitareas · estabilización 2022';
  call.organization='Ayuntamiento de Segura';
  call.location='Segura';call.province='Gipuzkoa';
  call.category='Servicios';call.group='AP';call.places=2;
  call.educationText='Graduado escolar o equivalente.';
  call.acceptedQualifications=['eso'];
  call.requirements=[call.educationText,'Perfil lingüístico 2 de euskera, preceptivo.'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Convocatoria histórica de estabilización de dos plazas laborales AP de trabajador/a multitareas por turno libre y concurso de méritos. Las bases específicas exigen Graduado escolar o equivalente y PL2 preceptivo; indican condiciones particulares que pueden corresponder a determinados puestos, sin atribuirlas indistintamente a ambas plazas. Las bases generales fijan veinte días hábiles desde el extracto en el BOE; no se calcula un cierre absoluto. El proceso tuvo valoración provisional de méritos publicada en junio de 2024, por lo que la inscripción está cerrada. No hay temario de examen. Esta ficha solo cubre estas dos plazas, no las demás convocatorias municipales ni vacantes actuales.';
  call.documents=[
    {title:'BOG 247/2022 · convocatoria y bases específicas de dos plazas multitareas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOG 247/2022 · bases generales de estabilización',url:GENERAL,kind:'bases',checkedAt:now,sha256:generalHash},
  ];
  call.sourceHash=hash(basesHash+generalHash);
  return callSchema.parse(call);
}

export async function scrapeSeguraMultitask2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  const general=await pdfText(client,GENERAL);
  return [parseSeguraMultitask2022(bases.text,bases.sha256,general.text,general.sha256,now)];
}
