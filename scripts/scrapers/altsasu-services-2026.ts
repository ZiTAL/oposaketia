import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,pdfText,stableId} from './shared';

const SOURCE='altsasu-services-2026';
export const ALTSASU_BASES='https://www.altsasu.net/wp-content/uploads/2026/03/Condicionado-contratacion-personas-desempleadas-SEFYCU-289709.pdf';
const EXPECTED_HASH='39e954392101daee517cebcb770ac2a52c63450fc00c8e172adfa656b879dbca';

export function parseAltsasuServices2026(pdf:string,sha256:string,now:string):Call[]{
  const text=clean(pdf);
  if(sha256!==EXPECTED_HASH
    ||!text.includes('Expediente 279822R')
    ||!text.includes('Ayuntamiento de Altsasu/Alsasua desea contratar a 8 personas desempleadas')
    ||!text.includes('Oficial u oficiala de servicios múltiples: Nº puestos: 4')
    ||!text.includes('Peón o peona de servicios múltiples: Nº puestos: 4')
    ||!text.includes('fecha límite el 31 de marzo de 2026')
    ||!text.includes('Contrato temporal de 6 meses a jornada completa'))
    throw new Error('El condicionado municipal de Altsasu 2026 requiere revisión');

  return ([
    {key:'oficial',title:'Oficial/a de servicios múltiples · contratación temporal 2026',group:'D',education:'EGB o equivalente.',requirements:['EGB o equivalente.','El permiso B se exige para uno de los puestos de oficial, según el condicionado.']},
    {key:'peon',title:'Peón/a de servicios múltiples · contratación temporal 2026',group:'E',education:'Consultar el perfil particular de la oferta gestionada por la Agencia de Empleo.',requirements:['Los requisitos particulares constan en la oferta gestionada por la Agencia de Empleo.']},
  ] as const).map(role=>{
    const call=baseCall(SOURCE,ALTSASU_BASES,now,'Navarra');
    call.id=stableId(SOURCE,`279822R-${role.key}`);
    call.title=role.title;call.organization='Ayuntamiento de Altsasu / Alsasua';
    call.location='Altsasu / Alsasua';call.province='Navarra';
    call.category='Servicios';call.group=role.group;call.places=4;
    call.educationText=role.education;
    call.acceptedQualifications=role.key==='oficial'?educationIds(role.education):[];
    call.requirements=[...role.requirements,'Inscripción mediante la Agencia de Empleo de Altsasu / Alsasua.'];
    call.deadline='2026-03-31';call.status='Cerrada';
    call.description='Contratación temporal de seis meses a jornada completa para obras y servicios municipales. El plazo de inscripción terminó el 31/03/2026. El condicionado remite los perfiles particulares a las ofertas de la Agencia de Empleo; no se presume la vigencia actual ni la cobertura de otros procesos municipales.';
    call.topics=[];call.sourceHash=hash(sha256);
    call.documents=[{title:'Condicionado municipal · expediente 279822R',url:ALTSASU_BASES,kind:'bases',checkedAt:now,sha256}];
    return callSchema.parse(call);
  });
}

export async function scrapeAltsasuServices2026(client:OfficialClient,now:string):Promise<Call[]>{
  const pdf=await pdfText(client,ALTSASU_BASES);
  return parseAltsasuServices2026(pdf.text,pdf.sha256,now);
}
