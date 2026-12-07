import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='arrankudiaga-secretary-2025';
export const ARRANKUDIAGA_LIST='https://www.arrankudiaga-zollo.eus/es-ES/Ayuntamiento/OfertasPublicasdeempleo/Paginas/default.aspx';
export const ARRANKUDIAGA_CALL='https://www.arrankudiaga-zollo.eus/es-ES/Ayuntamiento/OfertasPublicasdeempleo/Paginas/empleo_secretaria-intervencion-2025.aspx';
export const ARRANKUDIAGA_BASES='https://www.arrankudiaga-zollo.eus/es-ES/Ayuntamiento/OfertasPublicasdeempleo/secretaria_intervencion_2025/20250425-idazkari-kontuhartzaile-bases.pdf';
export const ARRANKUDIAGA_RESOLUTION='https://www.arrankudiaga-zollo.eus/es-ES/Ayuntamiento/OfertasPublicasdeempleo/secretaria_intervencion_2025/20251210-idazkari-kontuhartzailea-lan-poltsa-zuzenketa.pdf';
const BASES_SHA256='61548cfe92592bb6ee2388932a77b0c3e3c0c207812a55e793f15eeedf76e7bf';
const RESOLUTION_SHA256='04757dd7decf89c8826087b7a6886530b069921241778bf6626407e080b063f7';

export function parseArrankudiagaList(html:string){
  const $=load(html);
  const links=$('.link-item a[href]').toArray().filter(node=>new URL($(node).attr('href')!,ARRANKUDIAGA_LIST).href===ARRANKUDIAGA_CALL);
  if(links.length!==1||!/Secretaría-intervención\s*-\s*2025/i.test(clean($(links[0]).text())))throw new Error('Arrankudiaga-Zolloko 2025eko deialdia ez da aurkitu');
}

export function parseArrankudiagaPage(html:string){
  const $=load(html);
  const links=$('a[href]').toArray().map(node=>({title:clean($(node).text()),url:new URL($(node).attr('href')!,ARRANKUDIAGA_CALL).href}));
  for(const [url,title] of [[ARRANKUDIAGA_BASES,/^Bases \(PDF/i],[ARRANKUDIAGA_RESOLUTION,/^Corrección de bolsa de trabajo/i]] as const){
    if(links.filter(link=>link.url===url&&title.test(link.title)).length!==1)throw new Error(`Arrankudiaga-Zolloko agiria ez da aurkitu: ${url}`);
  }
}

export function parseArrankudiagaCall(basesText:string,basesHash:string,resolutionText:string,resolutionHash:string,now:string):Call{
  const bases=clean(basesText),resolution=clean(resolutionText);
  if(basesHash!==BASES_SHA256||resolutionHash!==RESOLUTION_SHA256
    ||!bases.includes('Ayuntamiento de Arrankudiaga-Zollo')
    ||!bases.includes('selección por el turno libre y mediante con- curso-oposición de una plaza')
    ||!bases.includes('titulación universitaria exigida para el ingreso en los')
    ||!bases.includes('perfil lingüístico de euskara de nivel 4')
    ||!bases.includes('20 días hábiles a contar a partir del día siguiente')
    ||!bases.includes('ANEXO II TEMARIO')
    ||!resolution.includes('aprobó, entre otras, la constitución de una bolsa'))
    throw new Error('Arrankudiaga-Zolloko oinarriak edo azken ebazpena aldatu dira');
  const call=baseCall(SOURCE,ARRANKUDIAGA_CALL,now,'Euskadi');
  call.id=stableId(SOURCE,'secretaria-intervencion-2025');
  call.title='Secretaría-Intervención · funcionario/a interino/a (2025)';
  call.organization='Ayuntamiento de Arrankudiaga-Zollo';call.location='Arrankudiaga-Zollo';call.province='Bizkaia';
  call.category='Administración';call.group='A1';call.places=1;
  call.educationText='Titulación universitaria exigida para el ingreso en los cuerpos o escalas del subgrupo A1, según las bases.';
  call.acceptedQualifications=['grado'];
  call.language={name:'euskera',level:'C2'};call.languageStatus='known';
  call.requirements=[call.educationText,'Nacionalidad española.','Perfil lingüístico 4 de euskera o equivalente; las bases prevén la excepción de PL3 si ninguna persona que supera el proceso acredita PL4.'];
  call.status='Cerrada';call.deadline=null;
  call.description='Concurso-oposición libre para una plaza interina de Secretaría-Intervención. Las bases fijan 20 días hábiles desde el anuncio en el BOB; no se calcula un último día absoluto. El decreto municipal de diciembre de 2025 corrige la bolsa constituida tras el proceso. Convocatoria histórica, sin vacante actual acreditada.';
  call.topics=[];call.syllabusUrl=ARRANKUDIAGA_BASES;
  call.sourceHash=hash(basesHash+resolutionHash);
  call.documents=[
    {title:'Bases y temario · BOB 78/2025',url:ARRANKUDIAGA_BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'Corrección de la bolsa de trabajo · diciembre de 2025',url:ARRANKUDIAGA_RESOLUTION,kind:'guia',checkedAt:now,sha256:resolutionHash},
  ];
  return callSchema.parse(call);
}

export async function scrapeArrankudiagaSecretary2025(client:OfficialClient,now:string):Promise<Call[]>{
  parseArrankudiagaList(await client.text(ARRANKUDIAGA_LIST));
  parseArrankudiagaPage(await client.text(ARRANKUDIAGA_CALL));
  const bases=await pdfText(client,ARRANKUDIAGA_BASES);
  const resolution=await pdfText(client,ARRANKUDIAGA_RESOLUTION);
  return [parseArrankudiagaCall(bases.text,bases.sha256,resolution.text,resolution.sha256,now)];
}
