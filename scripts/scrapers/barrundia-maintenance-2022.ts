import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='barrundia-maintenance-2022';
export const INDEX='https://www.barrundia.eus/es/oferta-publica-3/';
export const BASES='https://www.araba.eus/botha/Boletines/2021/062/2021_062_01997_C.pdf';
export const CORRECTION='https://www.barrundia.eus/eu/wp-content/uploads/2015/09/DTO-678.-CORRECCION-BASES.pdf';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2022-5622';
const BASES_HASH='cfc27feba782301c08c82f34fc375488ea7834e2cd4571c5877b5ff1c3aaf837';
const CORRECTION_HASH='188cb25cdb599170c40bd91c4b187b90e53b40a738f27ecc6265efc98ec575ce';

export function parseBarrundiaMaintenance2022(indexHtml:string,basesText:string,basesHash:string,correctionText:string,correctionHash:string,boeHtml:string,now:string):Call{
  const index=clean(load(indexHtml)('body').text());
  const bases=clean(basesText);
  const correction=clean(correctionText);
  const boe=clean(load(boeHtml)('body').text());
  if(!index.includes('Selección peona/peón mantenimiento')
    ||!index.includes('SESION DEL TRIBUNAL CALIFICADOR')
    ||!indexHtml.includes('dto-297.-aprobacion-de-bases.pdf')
    ||!indexHtml.includes('DTO-678.-CORRECCION-BASES.pdf')
    ||basesHash!==BASES_HASH
    ||!bases.includes('AYUNTAMIENTO DE BARRUNDIA')
    ||!bases.includes('2021-01997')
    ||!bases.includes('Titulación: graduado/a en educación secundaria obligatoria')
    ||!bases.includes('perfil lingüístico 2')
    ||!bases.includes('TEMARIO (22)')
    ||correctionHash!==CORRECTION_HASH
    ||!correction.includes('Carnet de conducir B2')
    ||!/Carnet de conducir B(?![A-Za-z0-9])/.test(correction)
    ||!boe.includes('BOE-A-2022-5622')
    ||!boe.includes('Una plaza de Peona/peón')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Barrundiako peoiaren deialdia edo zuzenketa berrikusi behar da');

  const call=baseCall(SOURCE,INDEX,now,'Euskadi');
  call.id=stableId(SOURCE,'peon-mantenimiento-2022');
  call.title='Peona/peón de mantenimiento · oposición libre';
  call.organization='Ayuntamiento de Barrundia';
  call.location='Barrundia';call.province='Araba / Álava';
  call.category='Servicios';call.group='C2';call.places=1;
  call.educationText='Graduado/a en educación secundaria obligatoria o título con los mismos efectos para el acceso al empleo público.';
  call.acceptedQualifications=['eso'];
  call.requirements=[call.educationText,'Permiso de conducir B (corrección de las bases).','Perfil lingüístico 2 de euskera, preceptivo.'];
  call.language=null;call.languageStatus='unknown';
  call.deadline=null;call.status='Cerrada';
  call.syllabusUrl=BASES;
  call.description='Una plaza funcionarial por oposición libre, con bolsa derivada. El BOTHA publica las bases y un temario de 22 temas. La corrección municipal sustituye el permiso B2 por B. El BOE fija un plazo de veinte días hábiles desde su publicación; la página municipal indica el 11 de mayo y la ficha agregada de Euskadi el 10 de mayo, por lo que no se fija aquí una fecha absoluta. Las actas posteriores confirman que el proceso histórico está cerrado. Sólo se cubre esta convocatoria.';
  call.documents=[
    {title:'BOTHA 62/2021, anuncio 2021-01997 · bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'Decreto municipal 678/2021 · corrección de las bases',url:CORRECTION,kind:'bases',checkedAt:now,sha256:correctionHash},
    {title:'BOE-A-2022-5622 · convocatoria',url:BOE,kind:'bases',checkedAt:now,sha256:hash(boeHtml)},
  ];
  call.sourceHash=hash(indexHtml+basesHash+correctionHash+boeHtml);
  return callSchema.parse(call);
}

export async function scrapeBarrundiaMaintenance2022(client:OfficialClient,now:string):Promise<Call[]>{
  const index=await client.text(INDEX);
  const bases=await pdfText(client,BASES);
  const correction=await pdfText(client,CORRECTION);
  const boe=await client.text(BOE);
  return [parseBarrundiaMaintenance2022(index,bases.text,bases.sha256,correction.text,correction.sha256,boe,now)];
}
