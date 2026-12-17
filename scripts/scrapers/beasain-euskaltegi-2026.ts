import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='beasain-euskaltegi-2026';
export const PAGE='https://www.beasain.eus/udala-eu/intereseko-informazioa/lan-eskaintza-beasain/7969-beasaingo-udaleko-euskaltegiko-bi-irakasle-plaza-finko-betetzeko-oposizio-lehiaketa';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2026/11/27/c2607648.pdf';
export const BOE='https://www.boe.es/boe/dias/2026/12/05/pdfs/BOE-A-2026-25609.pdf';
const BASES_HASH='4f7f20e78352e2c5af4c48801f99221852707e117b2f7f43b9b0e56afb019c39';
const BOE_HASH='d839ee43542c4e4a4fc53f219a6ae31c880b67afad0f650e0d69a2cd30d30b86';

export function parseBeasainEuskaltegi2026(page:string,basesText:string,basesHash:string,boeText:string,boeHash:string,now:string):Call {
  const bases=clean(basesText),boe=clean(boeText);
  if(!page.includes('2026/12/09tik 2027/01/08ra')
    ||!page.includes('BOE-A-2026-25609')
    ||basesHash!==BASES_HASH ||boeHash!==BOE_HASH
    ||!bases.includes('AYUNTAMIENTO DE BEASAIN')
    ||!bases.includes('dos (2) plazas fijas de profesor/a de Euskaltegi')
    ||!bases.includes('Grupo de clasificación: A2')
    ||!bases.includes('Titulación requerida: Título universitario de grado')
    ||!bases.includes('Perfil lingüístico: C2/C2')
    ||!bases.includes('TEMARIO GENERAL')
    ||!bases.includes('TEMAS ESPECÍFICOS')
    ||!boe.includes('BOE-A-2026-25609')
    ||!boe.includes('Dos plazas de Profesor/a de Euskaltegi')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Beasain: revisar la convocatoria de Euskaltegi 2026');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'OP01-2026');
  call.title='Profesor/a de Euskaltegi · dos plazas fijas 2026';
  call.organization='Ayuntamiento de Beasain';call.location='Beasain';call.province='Gipuzkoa';
  call.category='Educación';call.group='A2';call.places=2;
  call.educationText='Título universitario de grado o equivalente; las bases también enumeran Ingeniería Técnica, Diplomatura Universitaria, Arquitectura Técnica o equivalente.';
  call.acceptedQualifications=['grado'];
  call.requirements=[call.educationText,'Perfil lingüístico C2/C2 de euskera (PL4), acreditable mediante prueba del proceso o documentación admitida en las bases.'];
  call.language={name:'euskera',level:'C2'};call.languageStatus='known';
  call.deadline='2027-01-08';call.status=now.slice(0,10)>'2027-01-08'?'Cerrada':now.slice(0,10)<'2026-12-09'?'Próximamente':'Abierta';
  call.syllabusUrl=BASES;
  call.description='Concurso-oposición libre para dos plazas de personal laboral fijo del Euskaltegi municipal (OP01 de 2026). Los anexos I y II de las bases publican el temario general y los temas específicos; consulta el PDF para su texto íntegro. El BOE de 5 de diciembre de 2026 abre veinte días hábiles para solicitar, y el Ayuntamiento publica el periodo del 9 de diciembre de 2026 al 8 de enero de 2027, ambos inclusive. Esta ficha cubre solo este proceso, no las demás convocatorias de Beasain ni vacantes actuales.';
  call.documents=[
    {title:'BOG 227/2026 · bases y temario de las dos plazas de Euskaltegi',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2026-25609 · convocatoria y plazo de solicitudes',url:BOE,kind:'guia',checkedAt:now,sha256:boeHash},
  ];
  call.sourceHash=hash(basesHash+boeHash);
  return callSchema.parse(call);
}

export async function scrapeBeasainEuskaltegi2026(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  const boe=await pdfText(client,BOE);
  return [parseBeasainEuskaltegi2026(page,bases.text,bases.sha256,boe.text,boe.sha256,now)];
}
