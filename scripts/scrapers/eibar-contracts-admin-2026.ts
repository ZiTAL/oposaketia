import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='eibar-contracts-admin-2026';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2026/07/27/c2604938.pdf';
const BASES_HASH='7179d79f00f34c9f8296fc88a682175ea1c743e9f041d5b6e85b7dfe7355f91a';

export function parseEibarContractsAdmin2026(text:string,sha256:string,now:string):Call {
  const bases=clean(text);
  if(sha256!==BASES_HASH
    ||!bases.includes('AYUNTAMIENTO DE EIBAR')
    ||!bases.includes('GAO-I-2026-04938')
    ||!bases.includes('Administrativo/a de Contratación y Subvenciones')
    ||!bases.includes('subvenciones como funcionario/a de carrera')
    ||!bases.includes('sistema de concurso-')
    ||!bases.includes('— Grupo: C1.')
    ||!bases.includes('— Titulación: Bachiller o técnico/a.')
    ||!bases.includes('— Número de plazas: 1.')
    ||!bases.includes('— Nivel de euskera: C1-C1')
    ||!bases.includes('TEMARIO GENERAL')
    ||!bases.includes('TEMARIO ESPECÍFICO')
    ||!bases.includes('Tema 40. Real Decreto 203/2021'))
    throw new Error('Eibarko 2026ko kontratazio eta dirulaguntzetako administrariaren oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'gao-2026-04938');
  call.title='Administrativo/a de Contratación y Subvenciones · concurso-oposición 2026';
  call.organization='Ayuntamiento de Eibar';call.location='Eibar';call.province='Gipuzkoa';
  call.category='Administración';call.group='C1';call.places=1;
  call.educationText='Bachiller o técnico/a.';
  call.acceptedQualifications=['bachiller','fp-medio'];
  call.requirements=[call.educationText,'Euskera C1-C1 preceptivo; las bases permiten acreditarlo mediante el tercer ejercicio eliminatorio.'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;
  call.description='Convocatoria histórica de una plaza funcionarial de Administrativo/a de Contratación y Subvenciones por concurso-oposición, con creación de bolsa de trabajo. El BOG 140/2026 publica las bases y 40 temas. El BOE-A-2026-19379 publicó el extracto el 17 de septiembre de 2026 y abrió un plazo de veinte días hábiles desde el día siguiente; la inscripción está cerrada y no se calcula un último día absoluto. Esta ficha cubre sólo esta convocatoria, no otros procesos de Eibar, la vigencia de la bolsa ni vacantes actuales.';
  call.documents=[{title:'BOG 140/2026, GAO-I-2026-04938 · bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(sha256);
  return callSchema.parse(call);
}

export async function scrapeEibarContractsAdmin2026(client:OfficialClient,now:string):Promise<Call[]> {
  const bases=await pdfText(client,BASES);
  return [parseEibarContractsAdmin2026(bases.text,bases.sha256,now)];
}
