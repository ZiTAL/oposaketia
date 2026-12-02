import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,pdfText,stableId} from './shared';

const SOURCE='murillo-fruto-dining-2025';
export const PAGE='https://www.murilloelfruto.es/convocatoria-de-empleo-temporal-para-dos-puestos-de-trabajo-con-destino-al-comedor-escolar/';
export const BASES='https://www.murilloelfruto.es/wp-content/uploads/sites/43/2025/09/Convocatoria-de-empleo-dos-puestos-para-comedor-escolar.pdf';
const BASES_HASH='2863559981b05505cb2261dd83cc180b1c5bf71e804737c6941043a52dbcd9de';

export function parseMurilloFrutoDining2025(html:string,basesText:string,basesHash:string,now:string):Call[]{
  const $=load(html);
  const article=clean($('article').text()||$('body').text());
  const links=$('a[href]').map((_,a)=>$(a).attr('href')).get();
  const bases=clean(basesText);
  if(!article.includes('CONVOCATORIA DE EMPLEO TEMPORAL PARA DOS PUESTOS DE TRABAJO CON DESTINO AL COMEDOR ESCOLAR')
    ||!article.includes('El Ayuntamiento de Murillo el Fruto anuncia la convocatoria')
    ||!links.some(link=>link.replace(/^http:/,'https:')===BASES)
    ||basesHash!==BASES_HASH
    ||!bases.includes('Promotor/a: AYUNTAMIENTO DE MURILLO EL FRUTO')
    ||!bases.includes('Un puesto de Limpieza y servicio de comidas (Nivel E)')
    ||!bases.includes('Un puesto de Monitor/a escolar (Nivel D)')
    ||!bases.includes('hasta el 11 de septiembre de 2025')
    ||!bases.includes('Graduado Escolar o equivalente')
    ||!bases.includes('Graduado en ESO o equivalente')
    ||!bases.includes('carné de conducir tipo B y vehículo propio'))
    throw new Error('Murillo el Frutoko 2025eko comedor deialdia edo oinarriak aldatu dira');

  const common=(id:string,title:string,group:'D'|'E',education:string,requirements:string[],description:string):Call=>{
    const call=baseCall(SOURCE,PAGE,now,'Navarra');
    call.id=stableId(SOURCE,id);call.title=title;
    call.organization='Ayuntamiento de Murillo el Fruto';call.location='Murillo el Fruto';call.province='Navarra';
    call.category='Servicios';call.group=group;call.places=1;
    call.educationText=education;call.acceptedQualifications=educationIds(education);
    call.requirements=requirements;call.deadline='2025-09-11';call.status='Cerrada';
    call.description=description;call.sourceHash=hash(html+BASES_HASH);
    call.documents=[{title:'Resolución y bases firmadas · comedor escolar 2025/2026',url:BASES,kind:'bases',checkedAt:now,sha256:BASES_HASH}];
    return callSchema.parse(call);
  };
  return [
    common('limpieza-comedor','Limpieza y servicio de comidas · comedor escolar','E','Graduado Escolar o equivalente.',
      ['Graduado Escolar o equivalente.','Currículum vitae y documento de identidad.'],
      'Contrato temporal a tiempo parcial, septiembre de 2025 a junio de 2026. Selección mediante entrevista personal sobre las funciones del puesto. No se publica temario.'),
    common('monitor-comedor','Monitor/a escolar · comedor escolar','D','Graduado en ESO o equivalente.',
      ['Graduado en ESO o equivalente.','Currículum vitae y documento de identidad.','Certificado negativo de antecedentes penales y delitos de naturaleza sexual.','Carné de conducir tipo B y vehículo propio.'],
      'Contrato temporal a tiempo parcial, septiembre de 2025 a junio de 2026. Selección mediante casos prácticos sobre las funciones del puesto. La formación complementaria se valora como mérito; no se publica temario.')
  ];
}

export async function scrapeMurilloFrutoDining2025(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(PAGE),bases=await pdfText(client,BASES);
  return parseMurilloFrutoDining2025(html,bases.text,bases.sha256,now);
}
