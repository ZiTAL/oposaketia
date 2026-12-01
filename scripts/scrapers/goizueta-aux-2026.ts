import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

export const GOIZUETA_PAGE='https://goizueta.eus/eu/orria/deialdia-administrari-laguntzailea-behin-behineko-kontrataziorako-zerrendak';
export const GOIZUETA_BASES='https://goizueta.eus/files/pages/2026/507764a165c0631a7598d770c6ce85f9oinarriak-convocatoria-auxiliar-administrativa-erdarazpdf.pdf';
export const GOIZUETA_APPROVAL='https://goizueta.eus/files/pages/2026/19bc5ec36b8e87a321d445558562aeb09-2026-11-05-152-adm-laguntzailea-kontratazio-tenporalak-zerrenden-onarpena-lan-poltsa-web-orriapdf.pdf';

export function parseGoizuetaAux2026(html:string,basesText:string,basesHash:string,approvalText:string,approvalHash:string,now:string):Call{
  const $=load(html);
  const title=clean($('h3').first().text());
  const body=clean($('body').text());
  if(title!=='Deialdia. Administrari laguntzailea behin behineko kontrataziorako zerrendak'
    ||!body.includes('Administrari Laguntzaile lanpostua, aldi baterako kontratazioaren bidez betetzeko izangaien zerrenda')
    ||![GOIZUETA_BASES,GOIZUETA_APPROVAL].every(url=>$('a[href]').toArray().some(a=>new URL($(a).attr('href')!,GOIZUETA_PAGE).href===url)))
    throw new Error('Goizuetako 2026ko udal-fitxa edo dokumentu-estekak aldatu dira');
  const bases=clean(basesText),approval=clean(approvalText);
  for(const evidence of [
    'Ayuntamiento de Goizueta',
    'puesto de trabajo de Auxiliar Administrativo-a',
    'título de Graduado en ESO, Graduado Escolar, Formación Profesional de primer grado',
    'conocimiento oral y escrito C1 de euskara',
    '15 días naturales contados a partir del día siguiente al de publicación del anuncio en el Boletín Oficial de Navarra',
    'Anexo II. Temario',
    'En Goizueta, a 7 de agosto de 2026',
  ])if(!bases.includes(evidence))throw new Error(`Goizuetako oinarriak aldatu dira (${evidence})`);
  for(const evidence of ['2026ko azaroaren 5ean','ALDI BATERAKO KONTRATAZIORAKO','ZERRENDAK ONARTZEA'])
    if(!approval.includes(evidence))throw new Error(`Goizuetako zerrendaren onarpena aldatu da (${evidence})`);

  const call=baseCall('goizueta-aux-2026',GOIZUETA_PAGE,now,'Navarra');
  call.id=stableId('goizueta-aux-2026','2026-administrari-laguntzaile-zerrenda');
  call.title='Administrari laguntzailea · aldi baterako kontratazio-zerrenda';
  call.organization='Ayuntamiento de Goizueta';call.location='Goizueta';call.province='Navarra';
  call.category='Administración';call.group='D';call.places=null;
  call.educationText='Graduado en ESO, Graduado Escolar, Formación Profesional de primer grado o título equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Euskera C1 oral y escrito, acreditable mediante título o prueba.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Lista para necesidades de contratación temporal, mediante pruebas selectivas. Las bases fijan quince días naturales desde el anuncio en el BON, sin fecha final absoluta verificada aquí. La resolución municipal de 2026-11-05 aprueba la lista de aspirantes; no se aceptan nuevas solicitudes. El temario oficial figura en el anexo II de las bases.';
  call.topics=[];call.syllabusUrl=GOIZUETA_BASES;
  call.sourceHash=hash(html+basesHash+approvalHash);
  call.documents=[{title:'Bases y temario · auxiliar administrativo/a 2026',url:GOIZUETA_BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  return callSchema.parse(call);
}

export async function scrapeGoizuetaAux2026(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(GOIZUETA_PAGE);
  const bases=await pdfText(client,GOIZUETA_BASES);
  const approval=await pdfText(client,GOIZUETA_APPROVAL);
  return [parseGoizuetaAux2026(html,bases.text,bases.sha256,approval.text,approval.sha256,now)];
}
