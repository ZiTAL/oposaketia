import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='zestoa-summer-pools-2025';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2025/02/24/c2501081.pdf';
const BASES_HASH='af02e2a77b38d4990a5ce19ce08774f65e0187a4689d66ff82a6a4dee9b19dc7';

const pools=[
  {id:'open-monitor',title:'Bolsa de monitores/as de colonias abiertas 2025',extra:null},
  {id:'open-coordinator',title:'Bolsa de coordinadores/as de colonias abiertas 2025',extra:'Diploma de monitor/a de tiempo libre infantil o juvenil, o título reconocido como equivalente por la Dirección de Juventud del Gobierno Vasco.'},
  {id:'sports-monitor',title:'Bolsa de monitores/as deportivos de colonias deportivas y Uda Gazte 2025',extra:null},
  {id:'sports-coordinator',title:'Bolsa de coordinadores/as de colonias deportivas y Uda Gazte 2025',extra:'Ciclo Superior en Actividades Físicas y Deportivas terminado, o dos primeros años superados del Grado en Educación Primaria (Educación Física) o del Grado en Ciencias del Deporte y la Educación Física.'},
] as const;

export function parseZestoaSummerPools2025(text:string,sha256:string,now:string):Call[]{
  const bases=clean(text);
  if(sha256!==BASES_HASH
    ||!bases.includes('AYUNTAMIENTO DE ZESTOA')
    ||!bases.includes('GAO-I-2025-01081')
    ||!bases.includes('las siguientes 4 bolsas de trabajo')
    ||!bases.includes('Bolsa de trabajo de monitor@s de colonias abiertas.')
    ||!bases.includes('Bolsa de trabajo del/de la coordinador(@) de colonias')
    ||!bases.includes('Bolsa de trabajo de monitor@s deportivos de colonias de-')
    ||!bases.includes('Bolsa de trabajo del/de la coordinador(@) de colonias de-')
    ||!bases.includes('título de Educación Secundaria')
    ||!bases.includes('lingüístico C1 de euskera')
    ||!bases.includes('Diploma de monitora o monitor de tiempo libre infantil o ju-')
    ||!bases.includes('Haber finalizado la titulación en Ciclo Superior')
    ||!bases.includes('Haber superado los 2 primeros años del Grado en Educa-')
    ||!bases.includes('Eskabideak aurkezteko 20 laneguneko epea egongo da')
    ||!bases.includes('Para presentar las solicitudes habrá un plazo de 20 días')
    ||!bases.includes('contar desde el siguiente a la publicación de estas bases'))
    throw new Error('Zestoa: revisar las cuatro bolsas de colonias de 2025');

  return pools.map(pool=>{
    const call=baseCall(SOURCE,BASES,now,'Euskadi');
    call.id=stableId(SOURCE,pool.id);
    call.title=pool.title;
    call.organization='Ayuntamiento de Zestoa';call.location='Zestoa';call.province='Gipuzkoa';
    call.category='Servicios';call.group='Sin clasificar';call.places=null;
    call.educationText='Título de Educación Secundaria Obligatoria; para la coordinación se exige además la condición específica indicada en las bases.';
    call.acceptedQualifications=['eso'];
    call.language={name:'euskera',level:'C1'};call.languageStatus='known';
    call.requirements=['Título de Educación Secundaria Obligatoria.','Euskera C1 o prueba de aptitud lingüística del proceso.','Carecer de antecedentes penales por delitos de naturaleza sexual.',...(pool.extra?[pool.extra]:[])];
    call.deadline=null;call.status='Cerrada';call.syllabusUrl=null;call.topics=[];
    call.description=`Bolsa temporal de 2025 para las colonias municipales, por concurso de méritos. ${pool.extra?'Esta modalidad tiene una condición específica adicional. ':''}Las bases fijan 20 días hábiles para solicitar desde el día siguiente a su publicación en el BOG de 24 de febrero de 2025; el plazo está cerrado y no se calcula un último día absoluto. No se publica un número fijo de plazas ni un temario de oposición. Esta ficha no acredita vigencia de la bolsa, contrataciones actuales ni otras convocatorias de Zestoa.`;
    call.documents=[{title:'BOG 36/2025 · cuatro bolsas de colonias, convocatoria y bases',url:BASES,kind:'bases',checkedAt:now,sha256}];
    call.sourceHash=hash(sha256+pool.id);
    return callSchema.parse(call);
  });
}

export async function scrapeZestoaSummerPools2025(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return parseZestoaSummerPools2025(bases.text,bases.sha256,now);
}
