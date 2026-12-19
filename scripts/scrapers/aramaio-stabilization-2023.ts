import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='aramaio-stabilization-2023';
export const SPECIFIC='https://www.araba.eus/botha/Boletines/2022/145/2022_145_03440_C.pdf';
export const GENERAL='https://www.araba.eus/botha/Boletines/2022/145/2022_145_03438_C.pdf';
export const CORRECTION='https://www.araba.eus/botha/Boletines/2023/054/2023_054_01290_C.pdf';
export const BOE='https://www.boe.es/boe/dias/2023/07/20/pdfs/BOE-A-2023-16759.pdf';
const HASHES=['96f6f69ec622a684863ed62aa8e955dc831060c044cc99437e0d67f6c998c03a','270258545a841786620480aa9a558041d1e0e3a31f2789fb5e384244d4f0582f','ffe66d5638079cf585eb0b5ad61237eca03b9919dd5d438d2221c2dfe9f88bbd','04a85bb8fb0ef11a13715168eb005a055990c4b12df3eee2e06a7911690e51d5'] as const;
export type OfficialPdf={text:string;sha256:string};

export function parseAramaioStabilization2023(docs:[OfficialPdf,OfficialPdf,OfficialPdf,OfficialPdf],now:string):Call[]{
  const [specific,general,correction,boe]=docs;
  const [s,g,c,b]=docs.map(doc=>clean(doc.text));
  if(docs.some((doc,i)=>doc.sha256!==HASHES[i])
    ||!s.includes('AYUNTAMIENTO DE ARAMAIO')||!s.includes('2022-03440')
    ||!s.includes('Se convoca 1 plaza de la subescala de servicios')
    ||!s.includes('no se exige titulación')
    ||!s.includes('Se convoca 1 plaza correspondiente a personal')
    ||!s.includes('Diplomado Universitario, Ingeniero Técnico,')
    ||!g.includes('AYUNTAMIENTO DE ARAMAIO')||!g.includes('2022-03438')
    ||!c.includes('AYUNTAMIENTO DE ARAMAIO')||!c.includes('2023-01290')
    ||!c.includes('base 8.1')
    ||!b.includes('BOE-A-2023-16759')
    ||!b.includes('Una plaza de Operario/a de Servicios Múltiples')
    ||!b.includes('Una plaza de Técnico/a Profesional Euskara')
    ||!b.includes('veinte días hábiles'))
    throw new Error('Aramaio 2023: revisar convocatoria, bases y corrección oficiales');

  const documents:Call['documents']=[
    {title:'BOTHA 145/2022, 2022-03440 · bases específicas',url:SPECIFIC,kind:'bases',checkedAt:now,sha256:specific.sha256},
    {title:'BOTHA 145/2022, 2022-03438 · bases generales',url:GENERAL,kind:'bases',checkedAt:now,sha256:general.sha256},
    {title:'BOTHA 54/2023, 2023-01290 · corrección de la base general 8.1',url:CORRECTION,kind:'bases',checkedAt:now,sha256:correction.sha256},
    {title:'BOE-A-2023-16759 · extracto de convocatoria',url:BOE,kind:'bases',checkedAt:now,sha256:boe.sha256},
  ];
  const make=(key:string,title:string,group:string,educationText:string,acceptedQualifications:Call['acceptedQualifications'],requirements:string[],description:string):Call=>{
    const call=baseCall(SOURCE,BOE,now,'Euskadi');
    call.id=stableId(SOURCE,key);call.title=title;call.organization='Ayuntamiento de Aramaio';
    call.location='Aramaio';call.province='Araba / Álava';call.category=key==='operario'?'Servicios':'Educación';
    call.group=group;call.places=1;call.educationText=educationText;
    call.acceptedQualifications=acceptedQualifications;call.requirements=requirements;
    call.deadline=null;call.status='Cerrada';call.description=description;
    call.sourceHash=hash(docs.map(doc=>doc.sha256).join(':'));call.documents=documents;
    return callSchema.parse(call);
  };
  return [
    make('operario','Operario/a de servicios múltiples · estabilización 2023','E','No se exige titulación mínima.',[],['Las bases específicas no exigen titulación mínima.'],'Una plaza funcionarial de turno libre por concurso. El puesto tiene perfil lingüístico 2 con preceptividad vencida; la base lo trata como requisito para adjudicar el puesto. El BOE abrió veinte días hábiles desde el día siguiente al 20/07/2023; no se calcula fecha absoluta. Proceso histórico, sin temario de examen. Esta fuente no cubre otras convocatorias municipales ni vacantes actuales.'),
    make('euskara','Técnico/a profesional de Euskara y Educación · estabilización 2023','A2','Diplomado universitario, ingeniero técnico, arquitecto técnico, grado o equivalente.',['grado'],['Diplomado universitario, ingeniero técnico, arquitecto técnico, grado o equivalente.'],'Una plaza laboral de turno libre por concurso, con jornada del 50 %. El puesto tiene perfil lingüístico 4; la base lo trata como requisito para adjudicar el puesto. El BOE abrió veinte días hábiles desde el día siguiente al 20/07/2023; no se calcula fecha absoluta. Proceso histórico, sin temario de examen. Esta fuente no cubre otras convocatorias municipales ni vacantes actuales.'),
  ];
}

export async function scrapeAramaioStabilization2023(client:OfficialClient,now:string):Promise<Call[]>{
  const docs=await Promise.all([SPECIFIC,GENERAL,CORRECTION,BOE].map(url=>pdfText(client,url)));
  return parseAramaioStabilization2023(docs as [OfficialPdf,OfficialPdf,OfficialPdf,OfficialPdf],now);
}
