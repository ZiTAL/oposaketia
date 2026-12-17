import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='ordizia-electrician-2026';
export const PAGE='https://www.ordizia.eus/zure-zerbitzura/lan-eskaintza/9084-elektrikari-arduraduna';
export const BASES='https://www.ordizia.eus/images/Iragarki-taula/2026/11-Azaroa/c2607548.pdf';
const BASES_HASH='dea0d7b4546b15adc7256b75685fd6478cc1c9bd84e326a07a26d41a49424f56';

export function parseOrdiziaElectrician2026(html:string,pdf:string,pdfHash:string,now:string):Call {
  const $=load(html);
  const link=$('a[href]').filter((_,node)=>{
    try{return new URL($(node).attr('href')!,PAGE).href===BASES;}catch{return false;}
  });
  const pageText=clean($('body').text());
  const bases=clean(pdf);
  if(link.length!==1 || !pageText.includes('Izena emateko epea 2026/12/02 - 2026/12/31')
    || pdfHash!==BASES_HASH || !bases.includes('AYUNTAMIENTO DE ORDIZIA')
    || !bases.includes('una (1) plaza de Encargado/a Electricista')
    || !bases.includes('Grupo de clasificación: C2')
    || !bases.includes('Graduado en Educación Secundaria Obligatoria')
    || !bases.includes('Perfil lingüístico: B2/B2')
    || !bases.includes('TEMARIO GENERAL') || !bases.includes('TEMARIO ESPECÍFICO'))
    throw new Error('Ordizia: revisar la ficha y las bases de Electricista 2026');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'GAO-I-2026-07548');
  call.title='Encargado/a Electricista · concurso-oposición libre 2026';
  call.organization='Ayuntamiento de Ordizia';call.location='Ordizia';call.province='Gipuzkoa';
  call.category='Servicios';call.group='C2';call.places=1;
  call.educationText='Graduado en Educación Secundaria Obligatoria (G.E.S.O.) o equivalente.';
  call.acceptedQualifications=['eso'];
  call.requirements=[call.educationText,'Permiso de conducir clase B.','Perfil lingüístico B2/B2 de euskera, preceptivo.'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.deadline='2026-12-31';
  call.status=now.slice(0,10)>'2026-12-31'?'Cerrada':now.slice(0,10)>='2026-12-02'?'Abierta':'Pendiente de confirmar';
  call.syllabusUrl=BASES;
  call.description='Una plaza funcionarial C2 por concurso-oposición libre. La ficha municipal publica el plazo 2026-12-02 a 2026-12-31. Las bases del BOG 224/2026 incluyen los temarios general y específico; consulta el PDF para su texto íntegro. Esta fuente cubre solo la convocatoria GAO-I-2026-07548.';
  call.documents=[{title:'BOG 224/2026 · convocatoria, bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:pdfHash}];
  call.sourceHash=hash(html+pdfHash);
  return callSchema.parse(call);
}

export async function scrapeOrdiziaElectrician2026(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const pdf=await pdfText(client,BASES);
  return [parseOrdiziaElectrician2026(html,pdf.text,pdf.sha256,now)];
}
