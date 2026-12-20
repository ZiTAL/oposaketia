import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='barbarin-2021';
export const ADMIN_PAGE='https://barbarin.es/resolucion-2021-0016-20210830-barbarin-bases-convocatoria-oficial-administrativo-barbarin-luquin-y-villamayor-de-monjardin/';
export const ADMIN_BASES='https://barbarin.es/wp-content/uploads/2021/09/20210902_Resolucion_RESOLUCION-2021-0016-20210830-BARBARIN.-BASES-CONVOCATORIA-OFICIAL-ADMINISTRATIVO-BARBARIN-LUQUIN-Y-VILLAMAYOR-DE-MONJARDIN.pdf';
export const BANDO_PAGE='https://barbarin.es/bando-contratacion-temporal-1-empleado-a-de-servicios-multiples-y-un-encargado-a-del-centro-civico-del-ayuntamiento-de-barbarin/';
export const BANDO_PDF='https://barbarin.es/wp-content/uploads/2021/12/Bando-28-diciembre.pdf';
const ADMIN_HASH='d878f74da5e1597edcf7ccedb47b300b70524db4e7a972a45ed17e1115faa3a3';
const BANDO_HASH='442c8445d90c83a71ed0b8e7fa0841b125c34128d9a60b53164af42270cfbfb8';

function verifiedPage(html:string,url:string,title:string){
  const $=load(html);
  if(!clean($('h1').first().text()).includes(title)
    ||!$('a[href]').toArray().some(node=>$(node).attr('href')===url))
    throw new Error('Barbaringo udal-iragarkiaren dokumentu-esteka berrikusi behar da');
}

export function parseBarbarin2021(adminPage:string,adminText:string,adminHash:string,bandoPage:string,bandoText:string,bandoHash:string,now:string):Call[]{
  verifiedPage(adminPage,ADMIN_BASES,'RESOLUCION 2021-0016');
  verifiedPage(bandoPage,BANDO_PDF,'CONTRATACION TEMPORAL 1 EMPLEADO/A');
  const admin=clean(adminText),bando=clean(bandoText);
  if(adminHash!==ADMIN_HASH||bandoHash!==BANDO_HASH
    ||!admin.includes('RESOLUCIÓN DE ALCALDÍA')
    ||(!admin.includes('RESOLUCION-2021-0016')&&!admin.includes('Número: 2021-0016'))
    ||!admin.includes('Ayuntamiento de Barbarin')
    ||!admin.includes('concurso-oposición')
    ||!admin.includes('título de Bachiller, Formación Profesional de Segundo Grado o equivalente')
    ||!admin.includes('Estar inscrito como demandante empleo o demandante de mejora de empleo')
    ||!admin.includes('8 de septiembre de 2021')
    ||!admin.includes('ANEXO II')
    ||!admin.includes('Tema 13.')
    ||!bando.includes('AYUNTAMIENTO')||!bando.includes('BARBARIN')
    ||!bando.includes('CONTRATACION TEMPORAL 1 EMPLEADO/A DE SERVICIOS MÚLTIPLES')
    ||!bando.includes('1 ENCARGADO/A DE CENTRO CÍVICO')
    ||!bando.includes('Estar inscrito en la oficina de empleo de Estella antes del día 7 de Enero de 2022')
    ||!bando.includes('antes del día 14 de Enero'))
    throw new Error('Barbaringo 2021eko agiri ofizialak berrikusi behar dira');

  const officer=baseCall(SOURCE,ADMIN_PAGE,now,'Navarra');
  officer.id=stableId(SOURCE,'2021-0016-oficial-administrativo');
  officer.title='Oficial administrativo/a · contratación temporal';
  officer.organization='Ayuntamiento de Barbarin';officer.location='Barbarin, Luquin y Villamayor de Monjardín';officer.province='Navarra';
  officer.category='Administración';officer.group='C';officer.places=null;
  officer.educationText='Título de Bachiller, Formación Profesional de Segundo Grado o equivalente.';
  officer.acceptedQualifications=['bachiller','fp-superior'];
  officer.requirements=[officer.educationText,'Inscripción como demandante de empleo o de mejora de empleo en una oficina de empleo.'];
  officer.deadline='2021-09-08';officer.status='Cerrada';
  officer.description='Lista conjunta para necesidades temporales de Barbarin, Luquin y Villamayor de Monjardín mediante concurso-oposición. La resolución municipal de 2021 incluye bases y un temario de 13 temas. El plazo de solicitudes terminó el 08/09/2021; la vigencia actual de la lista no está verificada.';
  officer.syllabusUrl=ADMIN_BASES;officer.sourceHash=hash(adminPage+adminHash);
  officer.documents=[{title:'Barbarin · resolución 2021-0016, bases y temario',url:ADMIN_BASES,kind:'bases',checkedAt:now,sha256:adminHash}];

  const roles=[
    {key:'servicios-multiples',title:'Empleado/a de servicios múltiples',category:'Servicios' as const},
    {key:'centro-civico',title:'Encargado/a del centro cívico',category:'Servicios' as const},
  ];
  const calls=roles.map(role=>{
    const call=baseCall(SOURCE,BANDO_PAGE,now,'Navarra');
    call.id=stableId(SOURCE,`2021-bando-${role.key}`);
    call.title=role.title;call.organization='Ayuntamiento de Barbarin';call.location='Barbarin';call.province='Navarra';
    call.category=role.category;call.places=1;
    call.educationText='El bando no especifica una titulación académica.';
    call.requirements=['Inscripción como desempleado/a en la oficina de empleo de Estella, en la ocupación solicitada, antes del 07/01/2022.','Envío del currículum a ATE Asesores antes del 14/01/2022.'];
    call.deadline=null;call.status='Cerrada';
    call.description='Bando municipal del 28/12/2021 para un contrato temporal a media jornada durante 12 meses. Exige inscripción previa en el Servicio Navarro de Empleo y envío del currículum; no fija titulación académica, grupo ni temario. Fechas históricas ya vencidas.';
    call.sourceHash=hash(bandoPage+bandoHash);
    call.documents=[{title:'Barbarin · bando de contratación de 28/12/2021',url:BANDO_PDF,kind:'bases',checkedAt:now,sha256:bandoHash}];
    return callSchema.parse(call);
  });
  return [callSchema.parse(officer),...calls];
}

export async function scrapeBarbarin2021(client:OfficialClient,now:string):Promise<Call[]>{
  const adminPage=await client.text(ADMIN_PAGE),admin=await pdfText(client,ADMIN_BASES);
  const bandoPage=await client.text(BANDO_PAGE),bando=await pdfText(client,BANDO_PDF);
  return parseBarbarin2021(adminPage,admin.text,admin.sha256,bandoPage,bando.text,bando.sha256,now);
}
