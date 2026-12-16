import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='anoeta-aot-2026';
export const INDEX='https://www.anoeta.eus/eu/orria/lan-eskaintzak/1';
export const ARTICLE='https://www.anoeta.eus/eu/anoetako-udalak-administrazio-orokorreko-teknikari-lanpostua-behin-behinekoz-betetzeko-deialdia-ireki-du';
export const BASES='https://www.anoeta.eus/files/documents/2026/d5a1a90dea5a27d19c524035736e0564oinarriak-aot-anoeta-onapdf.pdf';
export const DECREE='https://www.anoeta.eus/files/documents/2026/418a1edc4012568e754f2d83c189ad7bdeketrua-2026-309pdf.pdf';
const BASES_HASH='4882d33fbf6743e7f40a7957d70f0b01d9ead250637fc9f8a3c0b5ff306672c0';
const DECREE_HASH='acbb3fea4bf3ac74af09d7fed4c8c08d927d9ea3c9651390a5810719d59cc576';

export function parseAnoetaAot2026(index:string,article:string,basesText:string,basesHash:string,decreeText:string,decreeHash:string,now:string):Call{
  const $index=load(index);
  const indexLinks=$index('a[href]').toArray().map(node=>new URL($index(node).attr('href')!,INDEX).href);
  const $=load(article);
  const articleLinks=$('a[href]').toArray().map(node=>new URL($(node).attr('href')!,ARTICLE).href);
  const bases=clean(basesText),decree=clean(decreeText);
  if(!indexLinks.includes(ARTICLE)
    ||!clean($('h1').first().text()).includes('Administrazio Orokorreko Teknikari')
    ||!articleLinks.includes(BASES)
    ||basesHash!==BASES_HASH||decreeHash!==DECREE_HASH
    ||!bases.includes('Anoetako Udalean hutsik dagoen Administrazio Orokorreko Teknikari-lanpostua')
    ||!bases.includes('A1 azpitaldekoa da eta 4. hizkuntza eskakizuna')
    ||!bases.includes('Zuzenbideko, Politika Zientzietako, Ekonomiako edo Enpresen')
    ||!bases.includes('LANBIDEKO lan eskaintzan izena emateko epea 15 egun naturalekoa')
    ||!decree.includes('162026009060')
    ||!decree.includes('Eskaerak aurkezteko epea amaituta')
    ||!decree.includes('2026ko abuztuaren 24ko')
    ||!decree.includes('zuzenketak onartu ziren oinarrietan'))
    throw new Error('Anoeta: berrikusi Administrazio Orokorreko teknikariaren deialdia eta agiriak');

  const call=baseCall(SOURCE,ARTICLE,now,'Euskadi');
  call.id=stableId(SOURCE,'162026009060');
  call.title='Administrazio Orokorreko teknikaria · bitarteko langilea';
  call.organization='Ayuntamiento de Anoeta';call.location='Anoeta';call.province='Gipuzkoa';
  call.category='Administración';call.group='A1';call.places=1;
  call.educationText='Zuzenbideko, Politika Zientzietako, Ekonomiako edo Enpresen Administrazio eta Zuzendaritzako gradua; Merkataritzako Intendente edo Aktuario gradua; edo legezko baliokidea.';
  call.acceptedQualifications=['derecho','ciencias-politicas','economia','ade'];
  call.language={name:'euskera',level:'C2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Euskarazko 4. hizkuntza-eskakizuna; oinarriek 3. hizkuntza-eskakizuna aplikatzeko salbuespena jasotzen dute 4.a egiaztatzen ez bada.'];
  call.status='Cerrada';call.deadline=null;call.topics=[];call.syllabusUrl=null;
  call.description='2026ko bitarteko teknikariaren plaza bakarra, Lanbideko 162026009060 eskaintzarekin. 309/2026 udal-dekretuak eskaerak aurkezteko epea amaituta dagoela baieztatzen du. Oinarriek 15 egun naturaleko epe erlatiboa ematen dute, baina azken egun absolutua ez da egiaztatu. Dekretuak abuztuaren 24ko oinarri-zuzenketa aipatzen du; zuzenketaren testua ez da hemen egiaztatu. Merezimendu-lehiaketa eta elkarrizketa dira hautaketa-faseak; ez dago oposizioko gai-zerrendarik.';
  call.documents=[
    {title:'Anoetako Udala · deialdiaren oinarriak',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'Anoetako Udala · 309/2026 onartuen dekretua',url:DECREE,kind:'guia',checkedAt:now,sha256:decreeHash},
  ];
  call.sourceHash=hash(basesHash+decreeHash);
  return callSchema.parse(call);
}

export async function scrapeAnoetaAot2026(client:OfficialClient,now:string):Promise<Call[]>{
  const index=await client.text(INDEX);
  const article=await client.text(ARTICLE);
  const bases=await pdfText(client,BASES);
  const decree=await pdfText(client,DECREE);
  return [parseAnoetaAot2026(index,article,bases.text,bases.sha256,decree.text,decree.sha256,now)];
}
