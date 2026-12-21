import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='luquin-secretary-2022';
export const POST='https://lukin.es/wp-json/wp/v2/posts/1054';
export const RESOLUTION='https://lukin.es/wp-content/uploads/2022/05/RESOLUCION-APROBACION-BASES-doble-firma.pdf';
export const BASES='https://lukin.es/wp-content/uploads/2022/05/BASES-DE-LA-CONVOCATORIA-SECRETARIA-AGRUPACION-diligenciadas.pdf';
const RESOLUTION_HASH='3ca882682a5510a23653baed273f7193587b74ab66c2f2d841db0a6b2673c01a';
const BASES_HASH='f614aa0e5614951116147c72dd837f0aef8ddfec645a5026aa044e85cf92b22d';

export function parseLuquinSecretary2022(postJson:string,resolutionHash:string,basesText:string,basesHash:string,now:string):Call {
  const post=JSON.parse(postJson) as {id?:number;title?:{rendered?:string};content?:{rendered?:string}};
  const page=clean(post.content?.rendered??'');
  const bases=clean(basesText);
  if(post.id!==1054||!clean(post.title?.rendered??'').includes('SECRETARÍA/INTERVENCIÓN')
    ||!page.includes(RESOLUTION)||!page.includes(BASES)
    ||resolutionHash!==RESOLUTION_HASH||basesHash!==BASES_HASH
    ||!bases.includes('AGRUPACIÓN DE AYUNTAMIENTOS DE IGÚZQUIZA, BARBARIN, LUQUIN')
    ||!bases.includes('provisión temporal mediante el sistema de concurso-oposición')
    ||!bases.includes('Grado en Derecho')
    ||!bases.includes('Grado en Ciencias Políticas y de la Administración')
    ||!bases.includes('Licenciatura en Sociología o Licenciatura en Ciencias Políticas y Sociología')
    ||!bases.includes('permiso de conducción B y de vehículo propio')
    ||!bases.includes('29 de mayo de 2022'))
    throw new Error('Luquingo 2022ko Idazkaritza deialdiaren agiriak berrikusi behar dira');

  const call=baseCall(SOURCE,POST,now,'Navarra');
  call.id=stableId(SOURCE,'secretaria-intervencion-agrupacion-2022');
  call.title='Secretaría/Intervención · contratación temporal y lista';
  call.organization='Agrupación de Ayuntamientos de Igúzquiza, Barbarin, Luquin y Villamayor de Monjardín';
  call.location='Igúzquiza, Barbarin, Luquin y Villamayor de Monjardín';
  call.province='Navarra';call.category='Administración';call.group='A';call.places=1;
  call.educationText='Grado en Derecho; Grado en Ciencias Políticas y de la Administración; Licenciatura en Sociología o en Ciencias Políticas y Sociología; títulos de grado correspondientes o equivalentes.';
  call.acceptedQualifications=['derecho','ciencias-politicas','sociologia'];
  call.requirements=[call.educationText,'Nacionalidad española.','Permiso de conducción B y vehículo propio.','Inscripción como demandante de empleo o de mejora de empleo.'];
  call.deadline='2022-05-29';call.status='Cerrada';
  call.description='Proceso histórico de concurso-oposición para cubrir temporalmente la Secretaría/Intervención de la agrupación y constituir una lista. Las bases municipales fijaron el cierre de solicitudes a las 24:00 del 29/05/2022. No publican un temario por temas; la base sexta describe las pruebas. No se ha comprobado la vigencia actual de la lista ni otras convocatorias de la agrupación.';
  call.documents=[
    {title:'Resolución firmada de aprobación de bases (2022)',url:RESOLUTION,kind:'guia',checkedAt:now,sha256:resolutionHash},
    {title:'Bases diligenciadas de Secretaría/Intervención (2022)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
  ];
  call.sourceHash=hash(postJson+resolutionHash+basesHash);
  return callSchema.parse(call);
}

export async function scrapeLuquinSecretary2022(client:OfficialClient,now:string):Promise<Call[]> {
  const post=await client.text(POST);
  const resolution=await client.get(RESOLUTION);
  if(!resolution.body.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Ebazpenaren estekak ez du PDFa itzuli');
  const bases=await pdfText(client,BASES);
  return [parseLuquinSecretary2022(post,hash(resolution.body),bases.text,bases.sha256,now)];
}
