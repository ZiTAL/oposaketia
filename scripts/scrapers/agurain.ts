import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

export const AGURAIN_PAGE='https://agurain.eus/eu/udala/enplegu-publikoa';
const basesPath='/documents/2843235/cf44dd5e-91bc-230a-9acd-b01b8a00722f';

export function parseAgurainPage(html:string):string{
  const $=load(html);
  const links=$('section.documents a.link[href]').toArray().filter(node=>
    clean($(node).text()).includes('administrari lan-poltsa bat sortzeko prozesua arautzeko oinarriak')
    && !clean($(node).text()).startsWith('Iragarkia:'));
  if(links.length!==1)throw new Error('Aguraingo administrari-poltsaren oinarriak ez dira identifikatu');
  const url=new URL($(links[0]).attr('href')!,AGURAIN_PAGE);
  if(url.origin!=='https://agurain.eus'||url.pathname!==basesPath||url.search)
    throw new Error('Aguraingo oinarri-agiriaren esteka aldatu da');
  return url.href;
}

export function parseAgurainBases(text:string,basesUrl:string,basesHash:string,now:string):Call{
  const body=clean(text);
  if(!body.includes('BOLSA DE TRABAJO PARA TRABAJOS ADMINISTRATIVOS (AUX. ADMINISTRATIVO/A Y ADMINISTRATIVO/A) EN EL AYUNTAMIENTO DE AGURAIN')
    ||!body.includes('Graduado Escolar o equivalente')
    ||!body.includes('Bachiller o Grado o equivalente')
    ||!body.includes('Perfil Lingüístico 2 (PL 2)')
    ||!body.includes('En Agurain, a 28 de febrero de 2025.')
    ||!body.includes('El procedimiento de selección se realizará mediante concurso de méritos'))
    throw new Error('Aguraingo 2025eko oinarriak ez datoz bat');
  const call=baseCall('agurain',AGURAIN_PAGE,now,'Euskadi');
  call.id=stableId('agurain','2025-administrari-lan-poltsa');
  call.title='Administrari eta administrari laguntzaileen lan-poltsa';
  call.organization='Ayuntamiento de Agurain';call.location='Agurain';call.province='Araba / Álava';
  call.category='Administración';call.places=null;
  call.educationText='Administrari laguntzailea: Graduado Escolar edo baliokidea. Administraria: Bachiller edo Grado edo baliokidea.';
  call.acceptedQualifications=['eso','bachiller','grado'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Euskara PL2 edo baliokidea; PL3 behar duten lanpostuetarako PL3.'];
  call.status='Cerrada';call.deadline=null;call.topics=[];call.syllabusUrl=null;
  call.description='2025eko aldi baterako administrazio-lanetarako merezimendu-lehiaketako poltsa. Oinarriek iragarkia argitaratu ondoko hamar egun balioduneko eskaera-epea ezartzen dute; ez da amaiera-data absoluturik kalkulatzen. Plaza kopururik eta azterketako gai-zerrendarik ez da argitaratzen.';
  call.sourceHash=hash(basesHash);
  call.documents=[{title:'Administrari eta administrari laguntzaileen lan-poltsaren oinarriak · 2025',url:basesUrl,kind:'bases',checkedAt:now,sha256:basesHash}];
  return callSchema.parse(call);
}

export async function scrapeAgurain(client:OfficialClient,now:string):Promise<Call[]>{
  const basesUrl=parseAgurainPage(await client.text(AGURAIN_PAGE));
  const bases=await pdfText(client,basesUrl);
  return [parseAgurainBases(bases.text,basesUrl,bases.sha256,now)];
}
