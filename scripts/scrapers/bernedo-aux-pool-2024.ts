import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='bernedo-aux-pool-2024';
export const BASES='https://www.araba.eus/BOTHA/Boletines/2024/103/2024_103_02790_C.pdf';
const BASES_SHA256='5e0376a09d370d9671480c505716fdf3a0b3146aa40c5d7fe96bc6413a6de23d';

export function parseBernedoAuxPool2024(basesText:string,basesHash:string,now:string):Call {
  const bases=clean(basesText);
  if(basesHash!==BASES_SHA256
    ||!bases.includes('AYUNTAMIENTO DE BERNEDO')
    ||!bases.includes('2024-02790')
    ||!bases.includes('ampliación de la bolsa de trabajo para auxiliar administrativo')
    ||!bases.includes('Grupo: C2')
    ||!bases.includes('Sistema de acceso: concurso')
    ||!bases.includes('Titulación: titulación de graduado en educación secundaria obligatoria, graduado escolar, formación profesional 1 o equivalente')
    ||!bases.includes('Conocimiento de euskera: perfil lingüístico 2 acreditado')
    ||!bases.includes('7 días hábiles desde su publicación en el BOTHA'))
    throw new Error('Bernedoko 2024ko administrari laguntzaileen lan-poltsaren oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'auxiliar-administrativo-pool-2024');
  call.title='Bolsa de auxiliar administrativo · 2024';
  call.organization='Ayuntamiento de Bernedo';call.location='Bernedo';call.province='Araba / Álava';
  call.category='Administración';call.group='C2';call.places=null;
  call.educationText='Graduado en Educación Secundaria Obligatoria, Graduado Escolar, Formación Profesional 1 o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 2 acreditado.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Ampliación de la bolsa de auxiliar administrativo C2 para servicios temporales del Ayuntamiento de Bernedo por concurso de méritos. Las bases publicadas el 11/09/2024 exigían PL2 acreditado y daban siete días hábiles desde su publicación en BOTHA para la primera convocatoria; no se calcula un último día absoluto. No hay plaza fija ni temario de examen. Proceso histórico cerrado; no se ha verificado la vigencia actual de la bolsa ni vacantes.';
  call.documents=[{title:'BOTHA 103/2024, anuncio 2024-02790 · convocatoria y bases',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeBernedoAuxPool2024(client:OfficialClient,now:string):Promise<Call[]> {
  const bases=await pdfText(client,BASES);
  return [parseBernedoAuxPool2024(bases.text,bases.sha256,now)];
}
