import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='beriain-coordinator-2026';
export const BERIAIN_PAGE='https://sedeelectronica.beriain.es/carpetaciudadana/tramite.aspx?idtramite=11194';
export const BERIAIN_BON='https://bon.navarra.es/es/anuncio/-/texto/2026/211/30';
export const BERIAIN_BASES='https://sedeelectronica.beriain.es/carpetaciudadana/documentoinformativo.aspx?id=1481&abrir=True&idioma=es';

export function parseBeriainCoordinator2026(page:string,bonHtml:string,basesText:string,basesHash:string,now:string):Call{
  const $=load(page);
  const links=new Set($('a[href]').toArray().map(node=>new URL($(node).attr('href')!,BERIAIN_PAGE).href));
  const pageText=clean($('body').text());
  if(!pageText.includes('coordinador/a Cultural-Deportivo para el Ayuntamiento de Beriain')
    ||!pageText.includes('Del 23/10/2026 al 06/11/2026')
    ||!links.has(BERIAIN_BON)||!links.has(BERIAIN_BASES))
    throw new Error('Beriáingo egoitzako deialdia edo agiri-estekak aldatu dira');

  const bon=load(bonHtml);
  const issuer=clean(bon('p.a-denominacion').first().text());
  const bonTitle=clean(bon('p.a-titulo').first().text());
  if(issuer!=='BERIÁIN'||!bonTitle.startsWith('Convocatoria para la constitución de una relación de aspirantes a la contratación temporal del puesto de trabajo de coordinador cultural-deportivo')
    ||!clean(bon('body').text()).includes('Resolución del alcalde número 457, de 8 de octubre de 2026'))
    throw new Error('Beriáingo BONeko deitzailea edo iragarkia aldatu da');

  const bases=clean(basesText);
  for(const fragment of [
    'coordinador Cultural-Deportivo para el Ayuntamiento de Beriain',
    'nivel B',
    'Grado, Diplomatura Universitaria, Ingeniería Técnica, Arquitectura Técnica o título declarado equivalente',
    'permiso de conducir vehículos de la clase B',
    'ANEXO II TEMARIO',
    'Normativa del Régimen Interno para el uso del Gazteleku',
  ])if(!bases.includes(fragment))throw new Error(`Beriáingo oinarriak aldatu dira (${fragment})`);

  const call=baseCall(SOURCE,BERIAIN_PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'bon-2026-211-30');
  call.title='Coordinador/a cultural-deportivo/a · contratación temporal';
  call.organization='Ayuntamiento de Beriáin';call.location='Beriáin';call.province='Navarra';
  call.category='Servicios';call.group='B';call.places=null;
  call.educationText='Grado universitario, Diplomatura Universitaria, Ingeniería Técnica, Arquitectura Técnica o título declarado equivalente.';
  call.acceptedQualifications=['grado'];
  call.language=null;call.languageStatus='known';
  call.requirements=[call.educationText,'Permiso de conducir B.'];
  call.deadline='2026-11-06';call.status='Cerrada';
  call.description='Concurso-oposición para constituir una relación de aspirantes a contratación temporal. La sede municipal fija el plazo del 23/10/2026 al 06/11/2026. El euskera se valora como mérito, no como requisito. Las bases incluyen un temario de 16 materias en el anexo II; no se presupone una contratación ni una plaza fija.';
  call.topics=[];call.syllabusUrl=BERIAIN_BASES;
  call.sourceHash=hash(page+bonHtml+basesHash);
  call.documents=[
    {title:'Convocatoria y bases municipales · anexo II, temario',url:BERIAIN_BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BON 2026/211/30 · anuncio oficial',url:BERIAIN_BON,kind:'guia',checkedAt:now,sha256:hash(bonHtml)},
  ];
  return callSchema.parse(call);
}

export async function scrapeBeriainCoordinator2026(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(BERIAIN_PAGE);
  const bon=await client.text(BERIAIN_BON);
  const bases=await pdfText(client,BERIAIN_BASES);
  return [parseBeriainCoordinator2026(page,bon,bases.text,bases.sha256,now)];
}
