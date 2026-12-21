import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,stableId} from './shared';

const SOURCE='peralta-registro-2026';
export const PERALTA_BASES='https://bon.navarra.es/es/anuncio/-/texto/2026/224/18';
export const PERALTA_MERITS='https://bon.navarra.es/es/anuncio/-/texto/2026/237/40';
export const PERALTA_TOPIC='https://bon.navarra.es/es/anuncio/-/texto/2026/240/11';

export function parsePeraltaRegistro2026(bases:string,merits:string,correction:string,now:string):Call{
  const $=load(bases);
  const paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get();
  const text=paragraphs.join('\n');
  const annex=paragraphs.indexOf('ANEXO II.–TEMARIO');
  const topics=annex<0?[]:paragraphs.slice(annex+1).filter(value=>/^\d+\.\u2013/.test(value));
  const m=clean(load(merits)('p[class^="foral-"]').text());
  const c=clean(load(correction)('p[class^="foral-"]').text());
  const education='Graduado Escolar, Formación Profesional de primer grado o equivalente';
  if(clean($('p.a-denominacion').first().text())!=='PERALTA'
    ||!clean($('p.a-titulo').first().text()).startsWith('Concurso-oposición de una plaza de auxiliar de registro y atención al público')
    ||!$('h2').map((_,node)=>clean($(node).text())).get().some(value=>value.includes('BOLETÍN Nº 224 - 10 de noviembre de 2026'))
    ||!text.includes('una plaza de auxiliar de registro de atención al público del Ayuntamiento de Peralta')
    ||!text.includes('nivel D')||!text.includes(education)
    ||!text.includes('plazo de veinte días naturales')
    ||!m.includes('Debe decir:–Se justificará mediante certificado')
    ||!m.includes('dedicación a oficial o auxiliar administrativo')
    ||!c.includes('Debe decir:12.–Decreto Foral 27/2021')
    ||topics.length!==16||topics[0]?.startsWith('1.–La Constitución Española')!==true
    ||!topics[11]?.startsWith('12.–Ley 27/201'))
    throw new Error('Peraltako 2026ko deialdia edo zuzenketak aldatu dira');
  topics[11]='12.–Decreto Foral 27/2021, de 14 de abril, por el que se crea y se regula el Registro Único de Parejas Estables de la Comunidad Foral de Navarra; capítulo II. Las inscripciones y el procedimiento registral.';
  const call=baseCall(SOURCE,PERALTA_BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2026-224-18');call.title='Auxiliar de registro y atención al público';
  call.organization='Ayuntamiento de Peralta';call.location='Peralta';call.province='Navarra';
  call.category='Administración';call.group='D';call.places=1;
  call.educationText=education+'.';call.acceptedQualifications=educationIds(education);
  call.requirements=[call.educationText];call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de una plaza funcionarial. El BON 224/2026 establece veinte días naturales desde el día siguiente a su publicación para solicitar. Dos correcciones oficiales modifican la justificación de servicios previos y el tema 12; este conector cubre solo este proceso.';
  call.topics=topics;call.syllabusUrl=PERALTA_BASES;call.sourceHash=hash(bases+merits+correction);
  call.documents=[
    {title:'BON 2026/224/18 · convocatoria, bases y 16 temas',url:PERALTA_BASES,kind:'bases',checkedAt:now,sha256:hash(bases)},
    {title:'BON 2026/237/40 · corrección de méritos',url:PERALTA_MERITS,kind:'bases',checkedAt:now,sha256:hash(merits)},
    {title:'BON 2026/240/11 · corrección del tema 12',url:PERALTA_TOPIC,kind:'bases',checkedAt:now,sha256:hash(correction)}];
  return callSchema.parse(call);
}
export async function scrapePeraltaRegistro2026(client:OfficialClient,now:string):Promise<Call[]>{
  const [bases,merits,correction]=await Promise.all([client.text(PERALTA_BASES),client.text(PERALTA_MERITS),client.text(PERALTA_TOPIC)]);
  return [parsePeraltaRegistro2026(bases,merits,correction,now)];
}
