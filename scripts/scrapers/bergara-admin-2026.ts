import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='bergara-admin-2026';
export const INDEX='https://www.bergara.eus/eu/node/4209';
export const PAGE='https://www.bergara.eus/eu/node/22501';
export const BASES='https://www.bergara.eus/sites/default/files/lan-eskaintza-oinarriak/lanbide_administrari_0.pdf';
const BASES_HASH='42195bba1957b9be56c19b20958108d27f5c89182afb83cc137339eba2457712';

function linksTo(html:string,base:string,target:string):boolean {
  const $=load(html);
  return $('a[href]').toArray().some(element=>new URL($(element).attr('href')!,base).href===target);
}

export function parseBergaraAdmin2026(index:string,page:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(page);
  const bases=clean(basesText);
  if(!linksTo(index,INDEX,PAGE)||!linksTo(page,PAGE,BASES)
    ||clean($('.field-name-field-kode .field-item').first().text())!=='2026LAAU0023'
    ||clean($('.field-name-field-azken-egun .date-display-single').first().text())!=='2026-12-10'
    ||basesHash!==BASES_HASH
    ||!bases.includes('Hirigintza Departamenturako administrari bat')
    ||!bases.includes('Formación Profesional de Grado Superior en la rama de Administración y Gestión')
    ||!bases.includes('Bachillerato u otra Formación Profesional de Grado Superior')
    ||!bases.includes('perfil lingüístico C1C1, preceptivo')
    ||!bases.includes('hasta el 10 de diciembre de 2026'))
    throw new Error('Bergarako 2026LAAU0023 deialdia edo oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'2026LAAU0023');
  call.title='Administrativo/a de Urbanismo · 2026LAAU0023';
  call.organization='Ayuntamiento de Bergara';call.location='Bergara';call.province='Gipuzkoa';
  call.category='Administración';call.group='Sin clasificar';call.places=1;
  call.educationText='FP de Grado Superior en Administración y Gestión, Bachillerato, otra FP de Grado Superior o titulación superior.';
  call.acceptedQualifications=['fp-superior','bachiller'];
  call.requirements=['Inscripción en Lanbide como demandante de empleo.','Residencia y empadronamiento en el Alto Deba.','Euskera C1 preceptivo.','Conocimiento de Excel.','Consulta las bases para los demás requisitos.'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.deadline='2026-12-10';call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
  call.description='Contratación temporal de una persona administrativa para Urbanismo en el programa local de empleo 2026 de Lanbide. La solicitud se dirigía a Lanbide y el plazo terminó el 10/12/2026. Las bases describen pruebas, pero no publican un temario enumerado. Esta ficha cubre solo el expediente 2026LAAU0023; otros procesos municipales y vacantes actuales quedan fuera.';
  call.documents=[{title:'Ayuntamiento de Bergara · bases 2026LAAU0023',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeBergaraAdmin2026(client:OfficialClient,now:string):Promise<Call[]> {
  const index=await client.text(INDEX),page=await client.text(PAGE),bases=await pdfText(client,BASES);
  return [parseBergaraAdmin2026(index,page,bases.text,bases.sha256,now)];
}
