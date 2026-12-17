import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='oiartzun-police-2026';
export const PAGE='https://www.oiartzun.eus/eu/Lan_eskaintza/Hautaketa_prozesuak/20260424/UDALTZAINGOAREN_OINARRIZKO_ESKALAKO_AGENTEAREN_5_PLAZA';
export const BASES='https://www.oiartzun.eus/fitxategiak/erab_2/1777010882-1_GAO_oinarriak.pdf';
export const AMENDMENT_PAGE='https://www.oiartzun.eus/eu/Iragarki_Taula/Iragarki_eta_oharrak/20261013/Oiartzungo_Udaleko_Udaltzaingoko_Oinarrizko_Eskalako_agente_plazak_txanda_irekian_eta_oposizio-lehiaketaren_bidez_betetzeko_hautaketa-prozesuaren_oinarriak_aldaketa';
export const AMENDMENT='https://www.oiartzun.eus/fitxategiak/erab_2/1792999088-Udaltzaingoko%20hautaketa_prozesuaren%20oinarriak%20aldaketa.pdf';
const BASES_HASH='e58afcd83dcac34fb7941a4a92b3f1849546439c0b63816621ab47dbb0e43d71';
const AMENDMENT_HASH='a1e4887ff0bc4ab9950b5e39be5db62684659de615ce25d8f8d92d11c679ee40';

function linksTo(html:string,page:string,target:string):boolean {
  const $=load(html);
  return $('a[href]').toArray().some(element=>new URL($(element).attr('href')!,page).href===target);
}

export function parseOiartzunPolice2026(page:string,amendmentPage:string,basesText:string,basesHash:string,amendmentText:string,amendmentHash:string,now:string):Call {
  const listing=clean(load(page)('body').text());
  const bases=clean(basesText),amendment=clean(amendmentText);
  if(!linksTo(page,PAGE,BASES)||!linksTo(amendmentPage,AMENDMENT_PAGE,AMENDMENT)
    ||!listing.includes('UDALTZAINGOAREN OINARRIZKO ESKALAKO AGENTEAREN 5 PLAZA')
    ||!listing.includes('2026/06/01')||basesHash!==BASES_HASH||amendmentHash!==AMENDMENT_HASH
    ||!bases.includes('subgrupo C1')||!bases.includes('Titulación mínima:')
    ||!bases.includes('permiso B')||!bases.includes('perfil lingüístico 3')
    ||!amendment.includes('dos plazas de Agente')||!amendment.includes('40 temas'))
    throw new Error('Oiartzungo Udaltzaingoaren 2026ko deialdia edo zuzenketa berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'udaltzaingoa-2026');
  call.title='Agente de Policía Local · convocatoria 2026 modificada';
  call.organization='Ayuntamiento de Oiartzun';call.location='Oiartzun';call.province='Gipuzkoa';
  call.category='Servicios';call.group='C1';call.places=2;
  call.educationText='Bachiller o equivalente, o cualquier otro título de nivel superior.';
  call.acceptedQualifications=['bachiller'];
  call.requirements=['Permiso de conducción B.','Perfil lingüístico 3 de euskera, preceptivo.','Consulta las bases para los demás requisitos de acceso.'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.deadline='2026-06-01';call.status='Cerrada';
  call.syllabusUrl=AMENDMENT;call.topics=[];
  call.description='Concurso-oposición libre de Policía Local. La página municipal conserva el título original de cinco plazas, pero la modificación oficial de 26/10/2026 reduce la convocatoria a dos plazas de la OPE 2025 y sustituye el anexo I por un temario de 40 temas. El plazo municipal terminó el 01/06/2026. Consulta ambos documentos para los requisitos y el temario vigentes. Esta ficha cubre solo este proceso histórico, no otros procesos de Oiartzun ni vacantes actuales.';
  call.documents=[
    {title:'BOG 75/2026 · bases originales',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOG 204/2026 · modificación de bases y temario',url:AMENDMENT,kind:'temario',checkedAt:now,sha256:amendmentHash},
  ];
  call.sourceHash=hash(basesHash+amendmentHash);
  return callSchema.parse(call);
}

export async function scrapeOiartzunPolice2026(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(PAGE),amendmentPage=await client.text(AMENDMENT_PAGE);
  const bases=await pdfText(client,BASES),amendment=await pdfText(client,AMENDMENT);
  return [parseOiartzunPolice2026(page,amendmentPage,bases.text,bases.sha256,amendment.text,amendment.sha256,now)];
}
