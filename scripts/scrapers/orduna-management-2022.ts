import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='orduna-management-2022';
export const PAGE='https://www.urduna.com/es-ES/Ayuntamiento/Empleopublico/Paginas/2024-tecnico-gestion.aspx';
export const BASES='https://www.urduna.com/es-ES/Ayuntamiento/Empleopublico/2024_tecnico_gestion/03-tec-gestion-cas.pdf';
export const APPOINTMENT='https://www.urduna.com/es-ES/Ayuntamiento/Empleopublico/2024_tecnico_gestion/08-nombramiento-funcionario-carrera-cas.pdf';
export const BASES_HASH='493ba4ba4b66b1f8f45097467fb0f05f69c54518e5bb04a9fea36ae43e100897';
export const APPOINTMENT_HASH='74cf6d490a8ffb84d0e8ad5332a536838999039520cd3293784cac733aa756b4';

export function parseOrdunaManagement2022(html:string,basesText:string,basesHash:string,appointmentText:string,appointmentHash:string,now:string):Call {
  const $=load(html);
  const links=$('a[href]').toArray().map(element=>new URL($(element).attr('href')!,PAGE).href);
  const bases=clean(basesText),appointment=clean(appointmentText);
  if(!links.includes(BASES)||!links.includes(APPOINTMENT)
    ||!clean($('body').text()).includes('Técnico/a de Gestión')
    ||basesHash!==BASES_HASH||appointmentHash!==APPOINTMENT_HASH
    ||!bases.includes('BOB-2022i248-(II-6290)')
    ||!bases.includes('Ayuntamiento de Orduña')
    ||!bases.includes('concurso de méritos de 1 plaza de Técnico/a de gestión')
    ||!bases.includes('PL3 con fecha de preceptividad 01/10/2017')
    ||!bases.includes('Titulación académica: Diplomado/a Universitario/a o equivalente')
    ||!appointment.includes('BOB-2024a184-(II-5002)')
    ||!appointment.includes('Nombramiento funcionario de carrera'))
    throw new Error('Las bases o el nombramiento de Técnico/a de Gestión de Orduña requieren revisión');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'management-technician-2022');
  call.title='Técnico/a de Gestión · estabilización 2022';
  call.organization='Ayuntamiento de Orduña';call.location='Orduña';call.province='Bizkaia';
  call.category='Administración';call.group='A2';call.places=1;
  call.educationText='Diplomado/a universitario/a o equivalente.';
  call.acceptedQualifications=[];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 3 preceptivo.'];
  call.status='Cerrada';
  call.description='Una plaza funcionarial A2 de Técnico/a de Gestión por turno libre y concurso de méritos de estabilización. Las bases se publicaron en BOB 248/2022; el nombramiento en BOB 184/2024 confirma que el proceso terminó. No hay temario de oposición ni se fija aquí una fecha límite absoluta de solicitudes. Sólo se cubre esta convocatoria histórica, no otras plazas municipales ni vacantes actuales.';
  call.documents=[{title:'BOB 248/2022 · bases (II-6290)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash+appointmentHash);
  return callSchema.parse(call);
}

export async function scrapeOrdunaManagement2022(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES,false);
  const appointment=await pdfText(client,APPOINTMENT,false);
  return [parseOrdunaManagement2022(html,bases.text,bases.sha256,appointment.text,appointment.sha256,now)];
}
