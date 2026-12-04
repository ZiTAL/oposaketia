import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='aena-vitoria-2026';
export const AENA_CALLS='https://empleo.aena.es/empleo/PFSrv?SEDE=0&accion=inicio';
export const AENA_DOCUMENTS='https://empleo.aena.es/empleo/PFSrv?accion=avisos&codigo=20260630&titulo=24+PLAZAS+TITULADOS%2FAS+UNIVERSITARIOS%2FAS';
const expected={
  bases:{id:'0050569EE56D1FE19DA64FB28EFE9382',sha:'35f0ec19c1577c1c740d550e62324104d749b62128a05cc82b916137ac7e70f4',title:'Bases de la convocatoria'},
  places:{id:'0050569EE56D1FE19DA65A24504F939D',sha:'bc9f3e14a1384ae192a718abbf1e81f0dc944e428d44c11bdc8d38a26fd129c0',title:'Anexo I · plazas y bolsas'},
  requirements:{id:'0050569EE56D1FE19DA66415C390339D',sha:'6c170d1e92a1f5641d77d7143766caf6d511b2796a25a519c8d146237f8cba84',title:'Anexo III · requisitos'},
  profile:{id:'0050569EE56D1FE19DA668F88EA3739F',sha:'814939bff6cc8cc33b26c93ddbebfbfd8bed6a8ca26616a898627dc1989bf580',title:'Anexo IV · perfil de Vitoria'},
  extension:{id:'0050569EE5161FE19F8A5446EE20C9C4',sha:'d50c58d17db05a220c8947bcd6a4feffeeeed9c837a14ddb7c8ad7cc12f877fe',title:'Resolución de ampliación del plazo'},
} as const;
type DocumentKey=keyof typeof expected;
type VerifiedDocument={url:string;text:string;sha256:string};

// Aena's page signs PDF links with short expirations. These document IDs also
// work on the same official endpoint without the expiring signature.
export function aenaDocumentUrls(listHtml:string,documentsHtml:string):Record<DocumentKey,string>{
  const list=load(listHtml),documents=load(documentsHtml);
  if(!list('h3').toArray().some(node=>clean(list(node).text())==='24 PLAZAS TITULADOS/AS UNIVERSITARIOS/AS')
    ||!clean(list('body').text()).includes('Fecha fin inscripción: 14/07/2026')
    ||!clean(documents('body').text()).includes('24 PLAZAS TITULADOS/AS UNIVERSITARIOS/AS'))
    throw new Error('Aena 2026 call listing requires review');
  const links=documents('a[href]').toArray().map(node=>{
    const raw=documents(node).attr('href')!;
    try {const url=new URL(raw.replace(/^http:\/\//,'https://'),AENA_DOCUMENTS);
      return url.hostname==='empleo.aena.es'&&url.pathname==='/documentos'?url.searchParams.get('docId'):null;
    }catch{return null;}
  });
  return Object.fromEntries(Object.entries(expected).map(([key,document])=>{
    if(!links.includes(document.id))throw new Error(`Aena ${key} document is missing`);
    return [key,`https://empleo.aena.es/documentos?get&pVersion=0047&contRep=HD&docId=${document.id}&compId=data&accessMode=r`];
  })) as Record<DocumentKey,string>;
}

export function parseAenaVitoria2026(documents:Record<DocumentKey,VerifiedDocument>,now:string):Call{
  for(const [key,expectedDocument] of Object.entries(expected))
    if(documents[key as DocumentKey].sha256!==expectedDocument.sha)throw new Error(`Aena ${key} PDF changed; review required`);
  const places=clean(documents.places.text),requirements=clean(documents.requirements.text);
  const profile=clean(documents.profile.text),extension=clean(documents.extension.text),bases=clean(documents.bases.text);
  if(!bases.includes('24 plazas de titulados universitarios')
    ||!/IE01-A-Técnico\/a Operaciones, Servicios,.*?1 AER\. VITORIA IE01-A-P08/i.test(places)
    ||!/IE01-A TÉCNICO DE OPERACIONES, SERVICIOS, INFRAESTRUCTURAS Y MANTENIMIENTO AEROPORTUARIO.*?Titulación: Título en Ingeniería, Arquitectura o Máster Oficial Universitario equivalente\. Idiomas: Inglés, mínimo nivel B1/s.test(requirements)
    ||!profile.includes('Referencia Perfil: IE01-A-P08')||!profile.includes('Lugar de trabajo: AEROPUERTO DE VITORIA')
    ||!extension.includes('Ampliar el plazo de solicitudes hasta las 23:59h. (hora peninsular) del próximo martes 14 de julio de 2026'))
    throw new Error('Aena Vitoria destination, requirements or extended deadline require review');
  const call=baseCall(SOURCE,AENA_DOCUMENTS,now,'Euskadi');
  call.id=stableId(SOURCE,'20260630-IE01-A-P08');
  call.title='Técnico/a de Operaciones, Servicios, Infraestructura y Mantenimiento Aeroportuario · Vitoria';
  call.organization='Aena S.M.E., S.A.';call.location='Aeropuerto de Vitoria';call.province='Araba / Álava';
  call.category='Servicios';call.group='Nivel A';call.places=1;
  call.educationText='Título en Ingeniería, Arquitectura o Máster Oficial Universitario equivalente.';
  // The catalogue has no generic engineering qualification ID. These are
  // its represented engineering fields; the official requirement is broader.
  call.acceptedQualifications=['arquitectura','ingenieria-informatica','ingenieria-industrial','ingenieria-civil','ingenieria-telecomunicaciones'];
  call.requirements=[call.educationText,'Inglés: nivel mínimo B1.','Edad mínima: 18 años; consultar los restantes requisitos generales en las bases.'];
  call.language=null;call.languageStatus='known';call.deadline='2026-07-14';call.status='Cerrada';
  call.description='Plaza IE01-A-P08 de la convocatoria externa de 24 titulados/as universitarios/as de Aena, con destino expreso en el Aeropuerto de Vitoria. La resolución de 10/07/2026 amplió la inscripción hasta el 14/07/2026. Convocatoria histórica cerrada. Los perfiles de entrevista son aspectos a valorar, no requisitos mínimos. No se ha identificado un temario enumerado para esta plaza; esta fuente sólo cubre esta plaza, no las bolsas ni las demás convocatorias de Aena.';
  call.documents=(Object.keys(expected) as DocumentKey[]).map(key=>({title:expected[key].title,url:documents[key].url,kind:key==='bases'||key==='places'||key==='requirements'?'bases' as const:'guia' as const,checkedAt:now,sha256:documents[key].sha256}));
  call.sourceHash=hash(Object.values(documents).map(document=>document.sha256).join(':'));
  call.reviewStatus='reviewed';
  return callSchema.parse(call);
}

export async function scrapeAenaVitoria2026(client:OfficialClient,now:string):Promise<Call[]>{
  const [listHtml,documentsHtml]=await Promise.all([client.text(AENA_CALLS),client.text(AENA_DOCUMENTS)]);
  const urls=aenaDocumentUrls(listHtml,documentsHtml);
  const documents={} as Record<DocumentKey,VerifiedDocument>;
  for(const key of Object.keys(expected) as DocumentKey[]){
    const pdf=await pdfText(client,urls[key]);documents[key]={url:urls[key],...pdf};
  }
  return [parseAenaVitoria2026(documents,now)];
}
