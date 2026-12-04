import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='asparrena-secretary-2026';
export const NOTICE='https://www.araba.eus/botha/Boletines/2026/082/2026_082_02117_C.pdf';
export const APPOINTMENT='https://www.araba.eus/botha/Boletines/2026/091/2026_091_02371_C.pdf';
const NOTICE_HASH='a01ed8d26f21fb197ce8dca8f128d468b3401cc736ff970133c7c139434aeea7';
const APPOINTMENT_HASH='968c49f746c4d9f7cc27ae05f84eba71db5c6fce96ae6c4ce0976937e90d9713';

export function parseAsparrenaSecretary2026(noticeText:string,noticeSha:string,appointmentText:string,appointmentSha:string,now:string):Call{
  const notice=clean(noticeText),appointment=clean(appointmentText);
  if(noticeSha!==NOTICE_HASH || appointmentSha!==APPOINTMENT_HASH
    || !notice.includes('lunes, 20 de julio de 2026')
    || !notice.includes('AYUNTAMIENTO DE ASPARRENA')
    || !notice.includes('Abrir un plazo de 5 días hábiles')
    || !notice.includes('El nombramiento recaerá en funcionario/a de administración local con habilitación de ca-')
    || !notice.includes('Perfil lingüístico: 3, con fecha de preceptividad vencida')
    || !appointment.includes('miércoles, 12 de agosto de 2026')
    || !appointment.includes('no habiéndose recibido ninguna solicitud de personal funcionario de carrera')
    || !appointment.includes('bolsa de trabajo vigente'))
    throw new Error('Asparrenako 2026ko deialdia eta izendapena berrikusi behar dira');

  const call=baseCall(SOURCE,NOTICE,now,'Euskadi');
  call.id=stableId(SOURCE,'secretaria-intervencion-2026');
  call.title='Secretaría-intervención · provisión para habilitación nacional';
  call.organization='Ayuntamiento de Asparrena';
  call.location='Araia, Asparrena';call.province='Araba / Álava';
  call.category='Administración';call.group='A';call.places=1;
  call.educationText='El anuncio exige habilitación de carácter nacional; no especifica una titulación académica concreta.';
  call.acceptedQualifications=[];
  call.requirements=['Ser funcionario/a de administración local con habilitación de carácter nacional.','El puesto tiene perfil lingüístico 3 con fecha de preceptividad vencida.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Provisión del puesto reservado a personal funcionario con habilitación nacional mediante las formas previstas en los artículos 49, 50 y 51 del Real Decreto 128/2018. El anuncio abrió cinco días hábiles desde su publicación el 20 de julio de 2026; no se calcula fecha absoluta. La orden foral posterior confirma que no hubo solicitudes de funcionarios de carrera y que se nombró a una persona de la bolsa interina municipal vigente. Esta convocatoria restringida está cerrada y no crea una bolsa nueva ni acredita vacantes actuales.';
  call.sourceHash=hash(noticeText+appointmentText);
  call.documents=[
    {title:'Convocatoria · BOTHA 82/2026, anuncio 2026-02117',url:NOTICE,kind:'bases',checkedAt:now,sha256:noticeSha},
    {title:'Nombramiento interino · BOTHA 91/2026, anuncio 2026-02371',url:APPOINTMENT,kind:'guia',checkedAt:now,sha256:appointmentSha},
  ];
  return callSchema.parse(call);
}

export async function scrapeAsparrenaSecretary2026(client:OfficialClient,now:string):Promise<Call[]>{
  const notice=await pdfText(client,NOTICE);
  const appointment=await pdfText(client,APPOINTMENT);
  return [parseAsparrenaSecretary2026(notice.text,notice.sha256,appointment.text,appointment.sha256,now)];
}
