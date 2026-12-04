import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='zigoitia-peons-2026';
export const NOTICE='https://www.zigoitia.eus/datos/noticia/documents/638/Bando%20para%20contrataci%C3%B3n%20de%20peones.pdf';
const NOTICE_HASH='fb100122b145a2810e6bd6a7ac61deb823b7d7b6290b9c764507e071213b7f56';

export function parseZigoitiaPeons2026(text:string,sha256:string,now:string):Call{
  const content=clean(text);
  if(sha256!==NOTICE_HASH
    ||!content.includes('Nº expediente: 681/2026')
    ||!content.includes('contratación de 2 peones durante 3 meses')
    ||!content.includes('empleo gestionada por Lanbide a partir del 3 de')
    ||!content.includes('diciembre de 2026')
    ||!content.includes('Estar en desempleo, inscrita y de alta como')
    ||!content.includes('demandante de empleo en Lanbide')
    ||!content.includes('Figurar en el Padrón Municipal')
    ||!content.includes('No haber sido contratada en las')
    ||!content.includes('convocatorias de promoción de empleo y de')
    ||!content.includes('Conocimientos de euskera 5 puntos'))
    throw new Error('Zigoitiko 2026ko peoien bandoa berrikusi behar da');

  const call=baseCall(SOURCE,NOTICE,now,'Euskadi');
  call.id=stableId(SOURCE,'peons-681-2026');
  call.title='Peón/a de mantenimiento · contratación temporal 2026';
  call.organization='Ayuntamiento de Zigoitia';
  call.location='Zigoitia';call.province='Araba / Álava';
  call.category='Servicios';call.places=2;
  call.educationText='El bando no especifica una titulación de acceso.';
  call.acceptedQualifications=[];
  call.requirements=['Estar en desempleo e inscrito/a y de alta como demandante de empleo en Lanbide.','Figurar en el padrón municipal de Zigoitia.','No haber sido contratado/a en las convocatorias de promoción de empleo y contratación de jóvenes de 2025.'];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='En curso';
  call.description='Dos contrataciones a jornada completa durante tres meses para mantenimiento de espacios verdes y forestales y pequeñas reparaciones. La selección se realiza mediante oferta gestionada por Lanbide desde el 3 de diciembre de 2026 y baremación de candidaturas. El euskera B1 o equivalente puntúa como mérito, no como requisito. El bando no publica plazo de solicitud, titulación exigida ni temario de examen. Esta ficha solo cubre el expediente 681/2026, no otros procesos municipales ni confirma que la oferta siga admitiendo candidaturas.';
  call.documents=[{title:'Ayuntamiento de Zigoitia · bando de contratación de peones 681/2026',url:NOTICE,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(text);
  return callSchema.parse(call);
}

export async function scrapeZigoitiaPeons2026(client:OfficialClient,now:string):Promise<Call[]>{
  const notice=await pdfText(client,NOTICE);
  return [parseZigoitiaPeons2026(notice.text,notice.sha256,now)];
}
