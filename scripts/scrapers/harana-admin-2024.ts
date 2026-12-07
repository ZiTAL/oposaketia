import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,htmlText,pdfText,stableId} from './shared';

const SOURCE='harana-admin-2024';
export const BASES='https://www.araba.eus/botha/Boletines/2022/147/2022_147_03494_C.pdf';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2024-16058';
const BASES_HASH='028204eb8f39c3168bc93061afd7760714ef0c6584f4596086c982180c0e14d6';

export function parseHaranaAdmin2024(basesText:string,basesHash:string,boeHtml:string,now:string):Call{
  const bases=clean(basesText);
  const boe=htmlText(boeHtml);
  if(basesHash!==BASES_HASH
    ||!bases.includes('2022-03494')
    ||!bases.includes('AYUNTAMIENTO DE VALLE DE ARANA')
    ||!bases.includes('Se convoca 1 plaza de la subescala Administrativo/a')
    ||!bases.includes('Título de Bachiller o Técnico (grupo C1)')
    ||!bases.includes('Perfil lingüístico 2 con')
    ||!bases.includes('preceptividad 4 de')
    ||!bases.includes('ANEXO I. TEMARIO')
    ||!boe.includes('BOE-A-2024-16058')
    ||!boe.includes('Una plaza de Administrativo de la plantilla de personal laboral fijo')
    ||!boe.includes('concurso-oposición')
    ||!boe.includes('veinte días hábiles')
    ||!boe.includes('número 23, de 24 de febrero de 2023'))
    throw new Error('Haranako administrariaren deialdia edo oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'administrativo-2024');
  call.title='Administrativo/a · estabilización 2024';
  call.organization='Ayuntamiento de Valle de Arana';
  call.location='Valle de Arana/Harana';call.province='Araba / Álava';
  call.category='Administración';call.group='C1';call.places=1;
  call.educationText='Título de Bachiller o Técnico (grupo C1).';
  call.acceptedQualifications=['bachiller','fp-medio'];
  call.requirements=[call.educationText,'Euskera, perfil lingüístico 2 preceptivo desde el 4 de agosto de 2018.'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Una plaza de personal laboral fijo, turno libre de estabilización por concurso-oposición. El BOTHA 147/2022 contiene las bases y el anexo de temario; el BOE publicó la convocatoria el 3 de agosto de 2024 y fijó veinte días hábiles desde el día siguiente. El plazo está cerrado y no se calcula su fecha final. El BOE cita una rectificación en el BOTHA 23/2023 cuyo texto no se ha podido comprobar; se deben consultar las bases rectificadas antes de usar detalles del examen o temario. Esta ficha cubre sólo este proceso histórico, no otros procesos municipales ni vacantes actuales.';
  call.sourceHash=hash(basesText+boeHtml);
  call.documents=[
    {title:'BOTHA 147/2022, anuncio 2022-03494 · bases originales y temario',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2024-16058 · convocatoria y plazo',url:BOE,kind:'bases',checkedAt:now,sha256:hash(boeHtml)},
  ];
  return callSchema.parse(call);
}

export async function scrapeHaranaAdmin2024(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  const boe=await client.text(BOE);
  return [parseHaranaAdmin2024(bases.text,bases.sha256,boe,now)];
}
