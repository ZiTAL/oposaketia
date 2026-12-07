import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='hernialde-services-2022';
export const PAGE='https://www.hernialde.eus/eu/lan-eskeintzak';
export const BASES='https://www.hernialde.eus/documents/198516/29148570/Oinarri+Arautzaileak.pdf/4d0db157-1dfb-caad-539a-931c82e377ae?t=1655207533000';
export const CORRECTION='https://www.hernialde.eus/documents/198516/29148566/errore+zuzenketa.pdf/64b27a9a-9ddc-3d1f-973d-0739c947bfea?t=1657283275000';
export const RESULT='https://www.hernialde.eus/documents/198516/41206155/2024-86Oposaketazerbitzuanitzetakolangilea.pdf/a6337cc2-48b0-41b1-6678-6fd5a73d0294?t=1729073170756';
const BASES_HASH='9f1cf4658cdb6b922a392ce23d408c551c2911014b1c841755a6ebcd05dbd9b0';
const CORRECTION_HASH='e30a2f9b388f7429a5300d5215c0adb7bd66a8e7d07ed8444cb73d4aa63d0916';
const RESULT_HASH='7732dbcc1783cf7c841ce805ae17fe94640345a35cacc74adad1bb376ceb23ab';

export function parseHernialdeServices2022(pageHtml:string,basesHash:string,correctionHash:string,resultHash:string,now:string):Call{
  const $=load(pageHtml);
  const article=$('.journal-content-article[data-analytics-asset-title="ZERBITZU ANITZETAKO LANGILEA"]');
  const links=new Map(article.find('a[href]').toArray().map(node=>[
    new URL($(node).attr('href')!,PAGE).href,clean($(node).text()),
  ]));
  if(article.length!==1||basesHash!==BASES_HASH||correctionHash!==CORRECTION_HASH||resultHash!==RESULT_HASH
    ||links.get(BASES)!=='GAOko iragarkia eta oinarri arautzaileak'
    ||links.get(CORRECTION)!=='1. Errore zuzenketa'
    ||!links.get(RESULT)?.includes('azken kalifikazioa'))
    throw new Error('Hernialdeko 2022ko zerbitzu anitzeko deialdia berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'services-worker-2022');
  call.title='Zerbitzu anitzetako langilea · 2022';
  call.organization='Ayuntamiento de Hernialde';
  call.location='Hernialde';call.province='Gipuzkoa';
  call.category='Servicios';call.group='E';call.places=1;
  call.educationText='Eskola-ziurtagiria; B1 gidabaimena ere ageri da oinarrietan.';
  call.requirements=['Eskola-ziurtagiria.','B1 gidabaimena.','1. hizkuntza-eskakizuna, derrigorrezkoa.'];
  call.language={name:'euskera',level:'B1'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='2022ko udal-deialdi historikoa, zerbitzu anitzetako langilearen plaza bakarra lehiaketa-oposizio librean betetzeko. Oinarriak irudi bidezko PDFan daude; 2022ko lehen zuzenketak derrigorrezko 1. hizkuntza-eskakizuna berresten du. 2024ko urriaren 16ko udal-ebazpenak azken kalifikazioak eta kontratazio-proposamena argitaratzen ditu. Ez da eskaera-epe absoluturik edo gai-zerrendarik ateratzen. Ebazpenak lan-poltsa eratzea onartzen du, baina gaurko indarraldia ez dago egiaztatuta. Ez ditu beste deialdiak edo egungo hutsuneak estaltzen.';
  call.documents=[
    {title:'Hernialdeko Udala · 2022ko deialdiaren oinarri arautzaileak',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'Hernialdeko Udala · 2022ko oinarrien lehen zuzenketa',url:CORRECTION,kind:'bases',checkedAt:now,sha256:correctionHash},
    {title:'Hernialdeko Udala · 2024/86 azken kalifikazioen ebazpena',url:RESULT,kind:'guia',checkedAt:now,sha256:resultHash},
  ];
  call.sourceHash=hash(pageHtml+basesHash+correctionHash+resultHash);
  return callSchema.parse(call);
}

export async function scrapeHernialdeServices2022(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PAGE);
  const bases=await client.get(BASES);
  const correction=await client.get(CORRECTION);
  const result=await client.get(RESULT);
  if(!bases.body.subarray(0,5).equals(Buffer.from('%PDF-'))||!correction.body.subarray(0,5).equals(Buffer.from('%PDF-'))||!result.body.subarray(0,5).equals(Buffer.from('%PDF-')))
    throw new Error('Hernialdeko agiri ofizialak ez dira PDF');
  return [parseHernialdeServices2022(page,hash(bases.body),hash(correction.body),hash(result.body),now)];
}
