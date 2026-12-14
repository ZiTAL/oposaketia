import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='areatza-oficios-2022';
export const PAGE='https://www.euskadi.eus/empleo_publico/personal-de-oficios-varios/web01-sedeopec/es/';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/aretaza_perso_ofi/es_def/adjuntos/Bases_Areatza_Oficios.pdf';
const BASES_HASH='504a004c370ff1a41d2c4a938573ada6f2b2674be105646740657a9e59508138';

export function parseAreatzaOficios2022(html:string,text:string,sha256:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(text);
  if(!linked||!page.includes('Personal de oficios varios')||!page.includes('Areatza')
    ||!page.includes('01/03/2024')||!page.includes('02/04/2024')
    ||sha256!==BASES_HASH||!bases.includes('BOB-2022b248-(II-6239)')
    ||!bases.includes('Ayuntamiento de Areatza')
    ||!bases.includes('Se convoca 1 plaza de Personal de oficios varios')
    ||!bases.includes('Subgrupo: C2')||!bases.includes('Fecha precept: No')
    ||!bases.includes('titulación de Graduado Escolar, Formación Profesional de Primer Grado (FP1) o equivalente')
    ||!bases.includes('El sistema de selección será el de concurso-oposición')
    ||!bases.includes('ANEXO I. TEMARIO'))
    throw new Error('Areatzako 2022ko ofizioetako deialdia berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'oficios-varios-2022');
  call.title='Personal de oficios varios · estabilización 2022';
  call.organization='Ayuntamiento de Areatza';call.location='Areatza';call.province='Bizkaia';
  call.category='Servicios';call.group='C2';call.places=1;
  call.educationText='Graduado Escolar, Formación Profesional de Primer Grado (FP1) o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.language=null;call.languageStatus='known';
  call.requirements=[call.educationText];
  call.deadline='2024-04-02';call.status='Cerrada';
  call.syllabusUrl=BASES;
  call.description='Una plaza C2 de personal de oficios varios, por turno libre y concurso-oposición de estabilización. El PL1 no tiene fecha de preceptividad y se valora como mérito. El anexo I de las bases del BOB 248/2022 contiene 11 temas. La ficha oficial en castellano indica solicitudes del 01/03/2024 al 02/04/2024. Su versión en euskera muestra un rótulo de puesto contradictorio; esta ficha y las bases en castellano coinciden. Proceso histórico cerrado; no acredita vacantes actuales ni cubre otras convocatorias de Areatza.';
  call.documents=[{title:'BOB 248/2022 · bases generales, específicas y temario (II-6239)',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(sha256);
  return callSchema.parse(call);
}

export async function scrapeAreatzaOficios2022(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseAreatzaOficios2022(html,bases.text,bases.sha256,now)];
}
