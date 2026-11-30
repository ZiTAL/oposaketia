import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='etxauri-2026';
const SERVICES='https://www.etxauri.eus/es/zerbitzu-anitzeko-langile-kontratazioaren-lan-poltsa-2/';
const CLEANING='https://www.etxauri.eus/es/garbiketako-lan-poltsa/';
const SERVICES_BASES='https://www.etxauri.eus/wp-content/uploads/sites/103/2026/02/Bases-lista-sustitucion-empleado_a-Servicios-Multiples.pdf';
const CLEANING_BASES='https://www.etxauri.eus/wp-content/uploads/sites/103/2026/03/Listas-LIMPIEZA.pdf';
const expectedHashes={
  services:'3b0fbf029d564cbde8f3393a9a7fe86c1eb7885055470dd624920128ebbaed01',
  cleaning:'80b9f148e7519f9e74229310588dd910470cbbfa6f0c85191bdd7730f9c0369b',
};

function checkPage(html:string,title:string,documentUrl:string){
  const $=load(html),article=$('article').first();
  if(!article.length||!clean(article.text()).includes(title)
    ||!article.find('a[href]').toArray().some(a=>new URL($(a).attr('href')!,documentUrl).href.replace(/^http:/,'https:')===documentUrl))
    throw new Error('Etxauriko udal-iragarkia edo agiri-esteka aldatu da');
}

export function parseEtxauri2026(servicesHtml:string,cleaningHtml:string,servicesPdf:Buffer,cleaningPdf:Buffer,now:string):Call[]{
  checkPage(servicesHtml,'BOLSA TRABAJO CONTRATACIÓN TEMPORAL EMPLEADA/O SERVICIOS MÚLTIPLES',SERVICES_BASES);
  checkPage(cleaningHtml,'LISTAS TRABAJO LIMPIEZA',CLEANING_BASES);
  if(!servicesPdf.subarray(0,4).equals(Buffer.from('%PDF'))||hash(servicesPdf)!==expectedHashes.services
    ||!cleaningPdf.subarray(0,4).equals(Buffer.from('%PDF'))||hash(cleaningPdf)!==expectedHashes.cleaning)
    throw new Error('Etxauriko oinarri ofizialen PDFak aldatu dira; eskuz berrikusi');

  const services=baseCall(SOURCE,SERVICES,now,'Navarra');
  services.id=stableId(SOURCE,'2026-services-list');
  services.title='Empleado/a de servicios múltiples · bolsa temporal';
  services.organization='Ayuntamiento de Etxauri';services.location='Etxauri';services.province='Navarra';
  services.category='Servicios';services.group='D';services.places=null;
  services.educationText='Graduado Escolar o equivalente.';
  services.acceptedQualifications=['eso'];
  services.requirements=['Graduado Escolar o equivalente.','Permiso de conducir B.'];
  services.deadline=null;services.status='Cerrada';
  services.description='Lista para necesidades temporales mediante oposición. Las bases exigen Graduado Escolar o equivalente y permiso B. El euskera B1, B2 o C1 se valora como mérito; no se exige para acceder. Las bases fijan quince días naturales desde la publicación, sin fecha absoluta de cierre verificada aquí. El portal ya publica el resultado y orden de aspirantes. No se publica un temario cerrado: la prueba comprende supuestos prácticos del puesto.';
  services.sourceHash=hash(servicesHtml+expectedHashes.services);
  services.documents=[{title:'Bases de la bolsa de servicios múltiples · 2026',url:SERVICES_BASES,kind:'bases',checkedAt:now,sha256:expectedHashes.services}];

  const cleaning=baseCall(SOURCE,CLEANING,now,'Navarra');
  cleaning.id=stableId(SOURCE,'2026-cleaning-list');
  cleaning.title='Personal de limpieza · lista de contratación temporal';
  cleaning.organization='Ayuntamiento de Etxauri';cleaning.location='Etxauri';cleaning.province='Navarra';
  cleaning.category='Servicios';cleaning.group='';cleaning.places=null;
  cleaning.educationText='No se especifica una titulación mínima; la escolaridad y otras titulaciones se puntúan como mérito.';
  cleaning.acceptedQualifications=[];cleaning.requirements=[];
  cleaning.deadline='2026-04-17';cleaning.status='Cerrada';
  cleaning.description='Lista de aspirantes para necesidades temporales de limpieza. Selección por baremación de documentos y, en caso necesario, entrevista. El aviso municipal firmado el 30/03/2026 fijó el 17/04/2026 como último día de presentación. Titulación, empadronamiento y euskera figuran en el baremo de méritos, sin requisito mínimo publicado. No hay temario.';
  cleaning.sourceHash=hash(cleaningHtml+expectedHashes.cleaning);
  cleaning.documents=[{title:'Aviso y baremo de la lista de limpieza · 2026',url:CLEANING_BASES,kind:'bases',checkedAt:now,sha256:expectedHashes.cleaning}];
  return [callSchema.parse(services),callSchema.parse(cleaning)];
}

export async function scrapeEtxauri2026(client:OfficialClient,now:string):Promise<Call[]>{
  const servicesHtml=await client.text(SERVICES),cleaningHtml=await client.text(CLEANING);
  const servicesPdf=(await client.get(SERVICES_BASES)).body,cleaningPdf=(await client.get(CLEANING_BASES)).body;
  return parseEtxauri2026(servicesHtml,cleaningHtml,servicesPdf,cleaningPdf,now);
}
