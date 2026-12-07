import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='mutriku-peon-pool-2025';
export const BASES='https://www.mutriku.eus/eu/albisteak/oinarriak-peoi-lan-poltsa-2025.pdf';
const BASES_HASH='2a0de07b4181d1129464c116db141198326daa112d95c230eba99d2171d4259c';

export function parseMutrikuPeonPool2025(basesText:string,basesHash:string,now:string):Call{
  const bases=clean(basesText);
  if(basesHash!==BASES_HASH
    ||!bases.includes('TRABAJO DE PEÓN DE LA BRIGADA MUNICIPAL DE MUTRIKU')
    ||!bases.includes('N.º de plazas: 0 (bolsa de trabajo)')
    ||!bases.includes('conducir de clase B')
    ||!bases.includes('euskera PL 1')
    ||!bases.includes('certificado de escolaridad o equivalente')
    ||!bases.includes('en el plazo de 10 días hábiles')
    ||!bases.includes('ANEXO I. TEMARIO')
    ||!bases.includes('Tema 11: El municipio de Mutriku'))
    throw new Error('Mutrikuko 2025eko peoien lan-poltsaren oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'brigada-peon-pool-2025');
  call.title='Bolsa de peones de servicios varios · brigada municipal 2025';
  call.organization='Ayuntamiento de Mutriku';
  call.location='Mutriku';call.province='Gipuzkoa';
  call.category='Servicios';call.group='AP';call.places=null;
  call.educationText='Certificado de escolaridad o equivalente.';
  call.acceptedQualifications=[];
  call.requirements=[call.educationText,'Permiso de conducir de clase B.','Perfil lingüístico 1 de euskera; el ayuntamiento prevé una prueba para acreditarlo solo en este proceso.'];
  call.language={name:'euskera',level:'B1'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;
  call.topics=[
    'Tema 1. Estatuto Básico del Empleado Público: personal, derechos, deberes y código de conducta.',
    'Tema 2. Organización municipal: órganos y competencias municipales.',
    'Tema 3. Ley vasca 4/2005 de igualdad: título preliminar, objeto, ámbito y principios generales.',
    'Tema 4. Alumbrado público: concepto general y mantenimiento.',
    'Tema 5. Fontanería: reparaciones, materiales, herramientas y medidas.',
    'Tema 6. Albañilería: conceptos, materiales, herramientas y mantenimiento.',
    'Tema 7. Jardinería y zonas verdes: poda, maquinaria y fitosanitarios.',
    'Tema 8. Pintura de edificios y locales: materiales, herramientas, defectos y reparaciones.',
    'Tema 9. Trabajos básicos de carpintería.',
    'Tema 10. Seguridad y salud laboral y prevención de riesgos.',
    'Tema 11. Municipio de Mutriku: término municipal y callejero.',
  ];
  call.description='Bolsa de trabajo de personal laboral para cubrir necesidades temporales de peones de servicios varios de la brigada municipal. Las bases indican expresamente cero plazas: no se cuenta una vacante fija ni se garantiza contratación. Exigen certificado de escolaridad o equivalente, permiso B y PL1 de euskera; el Ayuntamiento puede comprobar este último mediante prueba válida solo para este proceso. Incluyen once temas y un plazo relativo de diez días hábiles, sin fecha de cierre absoluta verificada. Proceso histórico cerrado. Esta ficha cubre únicamente estas bases de 2025, no el resto de procesos municipales ni las vacantes actuales.';
  call.documents=[{title:'Bases municipales · bolsa de peones de la brigada 2025 y anexo de 11 temas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=basesHash;
  return callSchema.parse(call);
}

export async function scrapeMutrikuPeonPool2025(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseMutrikuPeonPool2025(bases.text,bases.sha256,now)];
}
