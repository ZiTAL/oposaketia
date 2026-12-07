import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='lazkao-admin-2026';
export const NOTICE='https://lazkao.eus/iragarkitaula/HAZ-iragarkia-sinatuta.pdf';
const NOTICE_HASH='961985ef9ee64c815a17c1fa662d9926b20b7a89b1d508d7c3ffabe1227f5242';

export function parseLazkaoAdmin2026(text:string,sha256:string,now:string):Call{
  const content=clean(text);
  if(sha256!==NOTICE_HASH
    ||!content.includes('ADMINISTRATIVO/A DE ATENCIÓN')
    ||!content.includes('CIUDADANA Y RECAUDACIÓN')
    ||!content.includes('situación de incapacidad')
    ||!content.includes('Título de')
    ||!content.includes('Bachiller, Técnico Superior')
    ||!content.includes('nivel C1 de Euskera')
    ||!content.includes('02 de')
    ||!content.includes('diciembre de 2026'))
    throw new Error('Lazkao: revisar el anuncio administrativo de 2026');

  const call=baseCall(SOURCE,NOTICE,now,'Euskadi');
  call.id=stableId(SOURCE,'atencion-ciudadana-recaudacion-2026');
  call.title='Administrativo/a de Atención Ciudadana y Recaudación · sustitución 2026';
  call.organization='Ayuntamiento de Lazkao';
  call.location='Lazkao';call.province='Gipuzkoa';
  call.category='Administración';call.places=1;
  call.educationText='Título de Bachiller, Técnico Superior de Formación Profesional o equivalente.';
  call.acceptedQualifications=['bachiller','fp-superior'];
  call.requirements=[call.educationText,'Nivel C1 de euskera.'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.deadline='2026-12-02';call.status=now.slice(0,10)>'2026-12-02'?'Cerrada':'Abierta';
  call.description='Contratación temporal para sustituir a una persona en incapacidad temporal, hasta que finalice dicha situación. Las solicitudes podían presentarse en Lanbide o en el Ayuntamiento, presencial o telemáticamente, hasta el 2 de diciembre de 2026. La experiencia administrativa en ayuntamientos, especialmente en Secretaría e Intervención, se valora como mérito. El anuncio no publica sistema selectivo, temario ni grupo de clasificación. Esta ficha cubre solo este anuncio histórico; no acredita vacantes actuales ni cubre los demás avisos del tablón.';
  call.documents=[{title:'Ayuntamiento de Lazkao · anuncio firmado de Atención Ciudadana y Recaudación',url:NOTICE,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(text);
  return callSchema.parse(call);
}

export async function scrapeLazkaoAdmin2026(client:OfficialClient,now:string):Promise<Call[]>{
  const notice=await pdfText(client,NOTICE);
  return [parseLazkaoAdmin2026(notice.text,notice.sha256,now)];
}
