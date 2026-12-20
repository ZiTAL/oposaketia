import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,htmlText,pdfText,stableId} from './shared';

const SOURCE='laudio-police-chief-2026';
export const LAUDIO_BASES='https://e-s.araba.eus/BOTHA/Boletines/2026/021/2026_021_00415_C.pdf';
export const LAUDIO_CORRECTION='https://www.araba.eus/botha/Boletines/2026/028/2026_028_00571_C.pdf';
export const LAUDIO_BOPV='https://www.euskadi.eus/bopv2/datos/2026/04/2601462a.shtml';
export const LAUDIO_BASES_SHA256='46b4cb040771fadc81e5d6fc42034fdeae700e7427b0f6e6ec409d924a117533';
export const LAUDIO_CORRECTION_SHA256='f4abe74920d4436bc1aa64ebeba085726361edb0169f1e60fa9d27fc276768a0';

export function parseLaudioPoliceChief2026(basesText:string,basesHash:string,correctionText:string,correctionHash:string,bopvHtml:string,now:string):Call {
  const bases=clean(basesText),correction=clean(correctionText),bopv=htmlText(bopvHtml);
  if(basesHash!==LAUDIO_BASES_SHA256||correctionHash!==LAUDIO_CORRECTION_SHA256
    ||!bases.includes('2026-00415')
    ||!bases.includes('AYUNTAMIENTO DE LLODIO')
    ||!bases.includes('puesto código 1011, oficial jefe/a de la policía local')
    ||!bases.includes('Ser funcionario/a de carrera de cualquiera de los cuerpos de la policía local o Autonómica Vasca')
    ||!bases.includes('Perfil lingüístico 3 de euskera')
    ||!correction.includes('2026-00571')
    ||!correction.includes('Subsanar los errores detectados en el decreto número 159')
    ||!correction.includes('versión euskera')
    ||!bopv.includes('N.º 63, martes 7 de abril de 2026')
    ||!bopv.includes('puesto código 1011')
    ||!bopv.includes('quince días hábiles contados a partir del siguiente al de la publicación de la convocatoria en el BOPV'))
    throw new Error('Laudio: las bases, la subsanación o el anuncio BOPV han cambiado');

  const call=baseCall(SOURCE,LAUDIO_BOPV,now,'Euskadi');
  call.id=stableId(SOURCE,'puesto-1011-2026');
  call.title='Oficial/a jefe/a de la Policía Local · puesto 1011';
  call.organization='Ayuntamiento de Llodio';call.location='Laudio/Llodio';call.province='Araba / Álava';
  call.category='Servicios';call.group='C1';call.places=1;
  call.educationText='Las bases no especifican una titulación académica concreta; el acceso está restringido a personal funcionario de carrera de cuerpos de policía local o de la Policía Autónoma Vasca.';
  call.requirements=['Personal funcionario de carrera de policía local o de la Policía Autónoma Vasca.','Categoría de suboficial u oficial de policía, o al menos cuatro años de servicio efectivo en categorías de la escala básica.','Perfil lingüístico 3 de euskera, preceptivo.'];
  call.language=null;call.languageStatus='unknown';
  call.deadline=null;call.status='Cerrada';
  call.description='Provisión por libre designación del puesto 1011. El BOTHA publicó las bases el 18 de febrero de 2026 y una corrección de la versión en euskera el 6 de marzo. El BOPV publicó el extracto el 7 de abril de 2026 y fijó quince días hábiles desde el día siguiente para solicitar. Es una convocatoria histórica cerrada; no se calcula aquí una fecha final absoluta. La selección valora méritos y puede incluir entrevista; no se publica temario de examen. Esta fuente cubre solo este puesto, no el resto del empleo municipal.';
  call.documents=[
    {title:'BOTHA 2026-00415 · bases completas',url:LAUDIO_BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOTHA 2026-00571 · corrección de las bases en euskera',url:LAUDIO_CORRECTION,kind:'bases',checkedAt:now,sha256:correctionHash},
    {title:'BOPV 1462/2026 · anuncio y plazo',url:LAUDIO_BOPV,kind:'calendario',checkedAt:now,sha256:hash(bopvHtml)},
  ];
  call.sourceHash=hash(basesHash+correctionHash+bopvHtml);
  return callSchema.parse(call);
}

export async function scrapeLaudioPoliceChief2026(client:OfficialClient,now:string):Promise<Call[]> {
  const bases=await pdfText(client,LAUDIO_BASES);
  const correction=await pdfText(client,LAUDIO_CORRECTION);
  const bopv=await client.text(LAUDIO_BOPV);
  return [parseLaudioPoliceChief2026(bases.text,bases.sha256,correction.text,correction.sha256,bopv,now)];
}
