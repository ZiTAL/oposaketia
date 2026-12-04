import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='berantevilla-stabilization-2022';
export const BASES='https://www.araba.eus/botha/Boletines/2022/145/2022_145_03426_C.pdf';
const BASES_HASH='a54347b5e9d0e66a0fafe501f260493488469e49c7ed9b2dc9f399631297172a';

export function parseBerantevillaStabilization2022(text:string,sha256:string,now:string):Call[]{
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('AYUNTAMIENTO DE BERANTEVILLA')
    ||!content.includes('lunes, 19 de diciembre de 2022')
    ||!content.includes('Aprobar la convocatoria del proceso de selección y las bases específicas')
    ||!content.includes('materia presupuestaria, tributaria y de contabilidad pública')
    ||!content.includes('por la tarde en la Biblioteca')
    ||!content.includes('titulación de E.S.O y/o F.P Básica, o equivalente')
    ||!content.includes('plazo de veinte (20) días hábiles')
    ||!content.includes('Del presente proceso selectivo no se creará bolsa de empleo'))
    throw new Error('Berantevillako 2022ko egonkortze-oinarriak berrikusi behar dira');

  const variants=[
    {key:'accounting',title:'Auxiliar administrativo/a · contabilidad pública',detail:'Funciones presupuestarias, tributarias y de contabilidad pública; PL2 con fecha de preceptividad 31/12/2024.'},
    {key:'library',title:'Auxiliar administrativo/a · biblioteca',detail:'Jornada partida con funciones en la casa consistorial y la biblioteca; PL2 sin fecha de preceptividad.'},
  ];
  return variants.map(({key,title,detail})=>{
    const call=baseCall(SOURCE,BASES,now,'Euskadi');
    call.id=stableId(SOURCE,key);
    call.title=title;
    call.organization='Ayuntamiento de Berantevilla';
    call.location='Berantevilla';call.province='Araba / Álava';
    call.category='Administración';call.group='C2';call.places=1;
    call.educationText='ESO, Formación Profesional Básica o equivalente.';
    call.acceptedQualifications=['eso'];
    call.requirements=[call.educationText];
    call.deadline=null;call.status='Cerrada';
    call.description=`Plaza de turno libre por concurso de méritos en la estabilización excepcional de 2022. ${detail} Las bases fijan veinte días hábiles desde el extracto en el BOE; no se calcula fecha absoluta. No se crea bolsa de empleo ni se publica temario de examen. Esta fuente cubre solo las dos plazas de este anuncio histórico.`;
    call.sourceHash=hash(text);
    call.documents=[{title:'Convocatoria y bases generales y específicas · BOTHA 145/2022, anuncio 2022-03426',url:BASES,kind:'bases',checkedAt:now,sha256}];
    return callSchema.parse(call);
  });
}

export async function scrapeBerantevillaStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return parseBerantevillaStabilization2022(bases.text,bases.sha256,now);
}
