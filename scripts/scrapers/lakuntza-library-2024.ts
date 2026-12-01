import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='lakuntza-library-2024';
export const LAKUNTZA_BON='https://bon.navarra.es/es/anuncio/-/texto/2024/90/29';
export const LAKUNTZA_BASES='https://www.lakuntza.eus/Argazkiak/files/20240422_Beste_Convocatoria%20Personal%20Biblioteca.pdf';
const BASES_SHA256='1a04f05b3d7d246f4814bdf13a784aff298425a1efdae8f982843cf65774aa45';
const EDUCATION='Bachillerato, Formación Profesional de Segundo Grado o equivalente';

export function parseLakuntzaLibrary2024(bonHtml:string,basesText:string,basesHash:string,now:string):Call{
  const bon=load(bonHtml);
  const bulletin=clean(bon('body').text());
  const bases=clean(basesText.normalize('NFKC'));
  if(clean(bon('p.a-denominacion').first().text())!=='LAKUNTZA'
    ||!clean(bon('h2').first().text()).includes('BOLETÍN Nº 90 - 2 de mayo de 2024')
    ||!bulletin.includes('Convocatoria para la provisión temporal, mediante concurso-oposición, de un puesto de trabajo de bibliotecario/a-dinamizador/a cultural')
    ||!bulletin.includes('Las bases de esta convocatoria se encuentran disponibles en la web www.lakuntza.eus')
    ||basesHash!==BASES_SHA256
    ||!bases.includes('CONVOCATORIA PARA LA PROVISIÓN TEMPORAL, MEDIANTE CONCURSO-OPOSICIÓN')
    ||!bases.includes('AYUNTAMIENTO DE LAKUNTZA CON REQUISITO C1 DE EUSKERA')
    ||!bases.includes('Titulación académica oficial de Bachillerato, Formación Profesional de Segundo Grado o')
    ||!bases.includes('Disponer del nivel C1 de euskera')
    ||!bases.includes('plazo de presentación de solicitudes será de quince días hábiles')
    ||!bases.includes('55 %')
    ||!/Anexo II/i.test(bases)
  )throw new Error('Lakuntzako 2024ko deialdia edo oinarriak aldatu dira');

  const call=baseCall(SOURCE,LAKUNTZA_BON,now,'Navarra');
  call.id=stableId(SOURCE,'2024-90-29-library');
  call.title='Bibliotecario/a-dinamizador/a cultural · 2024';
  call.organization='Ayuntamiento de Lakuntza';call.location='Lakuntza';call.province='Navarra';
  call.category='Servicios';call.group='C';call.places=1;
  call.educationText=EDUCATION+'.';call.acceptedQualifications=['bachiller','fp-superior'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Euskera C1, acreditable mediante certificado o prueba.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Puesto laboral temporal de biblioteca y dinamización cultural, al 55 % de jornada. Las bases fijan 15 días hábiles para solicitudes desde la publicación del anuncio en el BON 90/2024; no se calcula fecha absoluta. Las bases mencionan un Anexo II con temario, pero el PDF verificado de nueve páginas no lo contiene; no se extraen temas inexistentes en el documento.';
  call.sourceHash=hash(bonHtml+basesHash);
  call.documents=[{title:'Lakuntzako Udala · oinarriak 2024',url:LAKUNTZA_BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  return callSchema.parse(call);
}

export async function scrapeLakuntzaLibrary2024(client:OfficialClient,now:string):Promise<Call[]>{
  const bon=await client.text(LAKUNTZA_BON);
  const bases=await pdfText(client,LAKUNTZA_BASES);
  return [parseLakuntzaLibrary2024(bon,bases.text,bases.sha256,now)];
}
