import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const FUSTINANA_PAGE='https://fustinana.com/2026/11/20/fustinana-convoca-una-plaza-de-oficial-administrativo-a-y-otra-de-jefe-de-brigada/';
export const FUSTINANA_ADMIN='https://bon.navarra.es/es/anuncio/-/texto/2026/231/18';
export const FUSTINANA_BRIGADE='https://bon.navarra.es/es/anuncio/-/texto/2026/231/19';

export function parseFustinana2026(page:string,admin:string,brigade:string,now:string):Call[]{
  const municipal=load(page);
  const pageText=clean(municipal('body').text());
  const links=new Set(municipal('a[href]').toArray().map(node=>{
    try {const url=new URL(municipal(node).attr('href')!,FUSTINANA_PAGE);return url.origin+url.pathname;}
    catch{return '';}
  }));
  if(!pageText.includes('FUSTIÑANA CONVOCA UNA PLAZA DE OFICIAL ADMINISTRATIVO/A Y OTRA DE JEFE DE BRIGADA')
    ||!pageText.includes('9 de diciembre de 2026')
    ||!links.has(FUSTINANA_ADMIN)||!links.has(FUSTINANA_BRIGADE))
    throw new Error('Fustiñanako 2026ko udal-iragarkia aldatu da');

  const specs=[
    {html:admin,url:FUSTINANA_ADMIN,title:'Oficial administrativo/a',category:'Administración' as const,
      anchor:'una plaza del puesto de oficial administrativo de nivel C',qualification:'título de Bachillerato, de Formación Profesional de segundo grado',
      period:'veinte días naturales contados a partir del día siguiente',annex:'ANEXO I.–TEMARIO',topics:16,
      requirement:null},
    {html:brigade,url:FUSTINANA_BRIGADE,title:'Jefe/a de brigada',category:'Servicios' as const,
      anchor:'una plaza de jefe de brigada',qualification:'título de Bachiller, Formación Profesional de segundo grado',
      period:'20 días naturales contados a partir del día siguiente',annex:'ANEXO II.–TEMARIO',topics:17,
      requirement:'Estar en posesión del carnet de conducir, clase B1.'},
  ];
  return specs.map(spec=>{
    const bon=load(spec.html);
    const heading=clean(bon('h2').first().text());
    const issuer=clean(bon('p.a-denominacion').first().text());
    const items=bon('p[class^="foral-"]').toArray().map(node=>clean(bon(node).text()));
    const text=items.join(' ');
    const annex=items.indexOf(spec.annex);
    const topics=items.slice(annex+1).filter(item=>spec.topics===16?/^[Tt]ema \d+\.[–-]/.test(item):/^\d+\.\s/.test(item));
    const numbers=topics.map(item=>Number(item.match(/^(?:[Tt]ema )?(\d+)\./)?.[1]));
    if(issuer!=='FUSTIÑANA'||!heading.includes('231 - 19 de noviembre de 2026')
      ||!text.includes(spec.anchor)||!text.includes(spec.qualification)
      ||!text.includes(spec.period)||!text.includes('concurso-oposición')
      ||(spec.requirement&&!text.includes(spec.requirement))
      ||annex<0||numbers.join(',')!==Array.from({length:spec.topics},(_,i)=>i+1).join(','))
      throw new Error(`Fustiñanako 2026ko ${spec.title} oinarriak aldatu dira`);

    const call=baseCall('fustinana-2026',spec.url,now,'Navarra');
    call.id=stableId('fustinana-2026',spec.url);
    call.title=spec.title;call.organization='Ayuntamiento de Fustiñana';
    call.location='Fustiñana';call.province='Navarra';call.category=spec.category;
    call.group='C';call.places=1;
    call.educationText='Bachillerato, Formación Profesional de segundo grado o equivalente.';
    call.acceptedQualifications=['bachiller','fp-superior'];
    call.requirements=[call.educationText,...(spec.requirement?['Permiso de conducir: las bases dicen B1 en el requisito y B en la documentación.']:[])];
    call.language=null;call.languageStatus='unknown';
    call.deadline='2026-12-09';call.status=now.slice(0,10)<='2026-12-09'?'Abierta':'Cerrada';
    call.description=`Plaza funcionarial a jornada completa por concurso-oposición. El BON de 19/11/2026 fija ${spec.topics===16?'veinte':'20'} días naturales desde el día siguiente para solicitudes; el ayuntamiento publica el cierre del 09/12/2026. El anexo contiene ${spec.topics} temas.${spec.requirement?' Las bases difieren entre B1 (requisito) y B (documentación) para el permiso de conducir.':''}`;
    call.topics=topics;call.syllabusUrl=spec.url;call.sourceHash=hash(page+spec.html);
    call.documents=[{title:`BON 231/2026 · bases y ${spec.topics} temas`,url:spec.url,kind:'bases',checkedAt:now,sha256:hash(spec.html)}];
    return callSchema.parse(call);
  });
}

export async function scrapeFustinana2026(client:OfficialClient,now:string):Promise<Call[]>{
  return parseFustinana2026(await client.text(FUSTINANA_PAGE),await client.text(FUSTINANA_ADMIN),await client.text(FUSTINANA_BRIGADE),now);
}
