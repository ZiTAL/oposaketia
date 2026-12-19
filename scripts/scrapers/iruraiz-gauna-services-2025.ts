import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='iruraiz-gauna-services-2025';
export const BASES='https://www.araba.eus/BOTHA/Boletines/2025/077/2025_077_02040_C.pdf';
export const DEADLINE_CORRECTION='https://www.araba.eus/BOTHA/Boletines/2025/080/2025_080_02149_C.pdf';
export const CORRECTION='https://www.araba.eus/botha/Boletines/2026/022/2026_022_00450_C.pdf';
const BASES_HASH='d1dcfb09434edd0588a50e7f3f0da153eab34688d3891f412f0d5ab9bb21ee98';
const DEADLINE_CORRECTION_HASH='23a32b99135bff2401fde5e2023a546f0620280ce8d79c80b8368ac7cd84dd2c';
const CORRECTION_HASH='026382b0a12861acdaadbdd91bafbee9955d3e59747c7ff7a6a1a2e6cbc9012a';

export function parseIruraizGaunaServices2025(basesText:string,basesSha:string,deadlineCorrectionText:string,deadlineCorrectionSha:string,correctionText:string,correctionSha:string,now:string):Call{
  const bases=clean(basesText),deadlineCorrection=clean(deadlineCorrectionText),correction=clean(correctionText);
  if(basesSha!==BASES_HASH||deadlineCorrectionSha!==DEADLINE_CORRECTION_HASH||correctionSha!==CORRECTION_HASH
    ||!bases.includes('AYUNTAMIENTO DE IRURAIZ-GAUNA')||!bases.includes('2025-02040')
    ||!bases.includes('miércoles, 9 de julio de 2025')
    ||!bases.includes('certificado de escolaridad')||!bases.includes('permiso de circulación B')
    ||!bases.includes('perfil lingüístico 2')||!bases.includes('concurso-oposición')
    ||!bases.includes('30 de junio, a las 14:00 horas')
    ||!deadlineCorrection.includes('AYUNTAMIENTO DE IRURAIZ-GAUNA')||!deadlineCorrection.includes('2025-02149')
    ||!deadlineCorrection.includes('miércoles, 16 de julio de 2025')
    ||!deadlineCorrection.includes('Debe decir: El plazo para la presentación de instancias finalizará el día 12 de septiembre, a las 14:00 horas')
    ||!deadlineCorrection.includes('ANEXO I')
    ||!correction.includes('AYUNTAMIENTO DE IRURAIZ-GAUNA')||!correction.includes('2026-00450')
    ||!correction.includes('operario/a de servicios múltiples')
    ||!correction.includes('toda referencia hecha en el anuncio'))
    throw new Error('Iruraiz-Gaunako deialdia edo zuzenketa berrikusi behar da');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'operario-servicios-multiples-2025');
  call.title='Operario/a de servicios múltiples · contrato temporal';
  call.organization='Ayuntamiento de Iruraiz-Gauna';
  call.location='Iruraiz-Gauna';call.province='Araba / Álava';
  call.category='Servicios';call.group='Sin clasificar';call.places=1;
  call.educationText='Certificado de escolaridad o título equivalente.';
  call.acceptedQualifications=[];
  call.requirements=[call.educationText,'Permiso de conducción B.','Perfil lingüístico 2 de euskera o equivalente.'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.deadline='2025-09-12';call.status='Cerrada';
  call.description='Una contratación laboral temporal a jornada completa hasta la cobertura de la plaza en propiedad, por concurso-oposición, con dos ejercicios eliminatorios y valoración de experiencia. La corrección BOTHA 80/2025 sustituye el plazo erróneo de 30 de junio por el 12 de septiembre a las 14:00 y publica el formulario omitido; el año 2025 se toma del boletín de la corrección. La corrección BOTHA 22/2026 sustituye «alguacil o alguacila» por «operario/a de servicios múltiples». Se forma una bolsa para necesidades temporales. No se publica un temario enumerado ni se cubren otros procesos municipales.';
  call.documents=[
    {title:'BOTHA 77/2025, anuncio 2025-02040 · convocatoria y bases',url:BASES,kind:'bases',checkedAt:now,sha256:basesSha},
    {title:'BOTHA 80/2025, anuncio 2025-02149 · corrección del plazo y formulario',url:DEADLINE_CORRECTION,kind:'guia',checkedAt:now,sha256:deadlineCorrectionSha},
    {title:'BOTHA 22/2026, anuncio 2026-00450 · corrección del nombre del puesto',url:CORRECTION,kind:'guia',checkedAt:now,sha256:correctionSha},
  ];
  call.sourceHash=hash(basesText+'\n'+deadlineCorrectionText+'\n'+correctionText);
  return callSchema.parse(call);
}

export async function scrapeIruraizGaunaServices2025(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  const deadlineCorrection=await pdfText(client,DEADLINE_CORRECTION);
  const correction=await pdfText(client,CORRECTION);
  return [parseIruraizGaunaServices2025(bases.text,bases.sha256,deadlineCorrection.text,deadlineCorrection.sha256,correction.text,correction.sha256,now)];
}
