import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='justice-euskadi-2025';
export const JUSTICE_BASES='https://www.boe.es/buscar/doc.php?id=BOE-A-2025-27053';
export const JUSTICE_ADMITTED='https://www.boe.es/buscar/doc.php?id=BOE-A-2026-18721';

const corps=[
  {heading:'II.a)',name:'Gestión Procesal y Administrativa',general:20,reserved:2,total:22,education:'Grado, Licenciado, Diplomado Universitario, Ingeniero Técnico, Arquitecto Técnico o equivalente.',qualifications:['grado']},
  {heading:'II.b)',name:'Tramitación Procesal y Administrativa',general:42,reserved:5,total:47,education:'Bachillerato o equivalente.',qualifications:['bachiller']},
  {heading:'II.c)',name:'Auxilio Judicial',general:13,reserved:1,total:14,education:'Graduado en Educación Secundaria Obligatoria o equivalente.',qualifications:['eso']},
] as const;

export function parseJusticeEuskadi2025(basesHtml:string,admittedHtml:string,now:string):Call[]{
  const $=load(basesHtml),admitted=clean(load(admittedHtml)('#textoxslt').text());
  const body=clean($('#textoxslt').text());
  if(!clean($('title').text()).includes('BOE-A-2025-27053 Orden PJC/1549/2025')
    ||!body.includes('por turno libre y sistema selectivo de oposición')
    ||!body.includes('veinte días hábiles contados a partir del siguiente al de la publicación')
    ||!body.includes('Los programas que han de regir en la oposición se contienen en el anexo VI')
    ||!clean(load(admittedHtml)('title').text()).includes('BOE-A-2026-18721 Orden PJC/937/2026')
    ||!admitted.includes('Orden PJC/1549/2025')
    ||!admitted.includes('relaciones definitivas de personas aspirantes admitidas y excluidas'))
    throw new Error('Justicia Euskadi 2025: convocatoria, programa o cierre no identificados');

  return corps.map(corpsEntry=>{
    const heading=$('p').filter((_,node)=>clean($(node).text())===`${corpsEntry.heading} ${corpsEntry.name}`);
    if(heading.length!==1)throw new Error(`Justicia Euskadi 2025: anexo ${corpsEntry.heading} no identificado`);
    const row=heading.closest('table').find('tr').filter((_,node)=>clean($(node).find('td').first().text())==='País Vasco.');
    const values=row.find('td').toArray().slice(1).map(node=>Number(clean($(node).text())));
    if(row.length!==1||values.length!==3||values.join(',')!==[corpsEntry.general,corpsEntry.reserved,corpsEntry.total].join(','))
      throw new Error(`Justicia Euskadi 2025: plazas ${corpsEntry.name} no confirmadas`);
    if(!body.includes(`Para el Cuerpo de ${corpsEntry.name}: estar en posesión o en condiciones de obtener el título de ${corpsEntry.education}`))
      throw new Error(`Justicia Euskadi 2025: titulación ${corpsEntry.name} no confirmada`);
    const call=baseCall(SOURCE,JUSTICE_BASES,now,'Euskadi');
    call.id=stableId(SOURCE,corpsEntry.name);
    call.title=`${corpsEntry.name} · acceso libre OEP 2025`;
    call.organization='Administración de Justicia';call.location='Euskadi';call.province=null;
    call.category='Administración';call.group='Sin clasificar';call.places=corpsEntry.total;
    call.educationText=corpsEntry.education;call.acceptedQualifications=[...corpsEntry.qualifications];
    call.requirements=[corpsEntry.education,'Nacionalidad española; consultar las restantes condiciones del apartado 4 de las bases.'];
    call.status='Cerrada';call.deadline=null;
    call.description=`Orden PJC/1549/2025, acceso libre por oposición: ${corpsEntry.general} plazas del cupo general y ${corpsEntry.reserved} reservadas a personas con discapacidad en el ámbito territorial del País Vasco. El plazo de veinte días hábiles tras la publicación del 30/12/2025 ha concluido; la relación definitiva de aspirantes se publicó en 2026. La convocatoria no distribuye estos puestos entre Araba, Bizkaia y Gipuzkoa. El programa está en el anexo VI de las bases.`;
    call.syllabusUrl=JUSTICE_BASES;
    call.documents=[
      {title:'BOE-A-2025-27053 · convocatoria, bases y programas',url:JUSTICE_BASES,kind:'bases',checkedAt:now,sha256:hash(basesHtml)},
      {title:'BOE-A-2026-18721 · relación definitiva de aspirantes',url:JUSTICE_ADMITTED,kind:'guia',checkedAt:now,sha256:hash(admittedHtml)},
    ];
    call.sourceHash=hash(basesHtml+hash(admittedHtml));
    return callSchema.parse(call);
  });
}

export async function scrapeJusticeEuskadi2025(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await client.text(JUSTICE_BASES);
  const admitted=await client.text(JUSTICE_ADMITTED);
  return parseJusticeEuskadi2025(bases,admitted,now);
}
