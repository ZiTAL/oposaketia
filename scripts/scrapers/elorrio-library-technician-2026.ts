import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,linkList,pdfText,stableId} from './shared';

const SOURCE='elorrio-library-technician-2026';
export const INDEX='https://www.elorrio.eus/es-ES/Ayuntamiento/Secretaria/Empleo_publico/Paginas/default.aspx';
export const PAGE='https://www.elorrio.eus/es-ES/Ayuntamiento/Secretaria/Empleo_publico/Paginas/2025-2026-tecnico-a-biblioteca.aspx';
const DOCUMENT_ROOT='https://www.elorrio.eus/es-ES/Ayuntamiento/Secretaria/Empleo_publico/20252026tecnicoabiblioteca/';
export const DOCUMENTS=[
  {name:'20260112-bases-y-convocatoria-pruebas-selectivas-funcionarios-as-2025-2026-cas.pdf',title:'BOB 6/2026 · bases generales y específicas (II-37)',sha256:'24c7ae59ee196e12f0945c3671e018abbd882a336e18d008b10b975b89e760a5',marker:'BOB-2026a006-(II-37)'},
  {name:'20260119-13-II-124_cas-correcion-de-errores.pdf',title:'BOB 9/2026 · primera corrección (II-124)',sha256:'abd06f8c62cd1e0c4a62218f11e2070c321321048ef238dcbf4b5e9e7de88fc8',marker:'BOB-2026a009-(II-124)'},
  {name:'20260126-segunda-correccion-errores-cas.pdf',title:'BOB 16/2026 · segunda corrección (II-294)',sha256:'08f969af237f489cdfaec996b582cb875761758d24b83cd10cad9d7bb6b4d67d',marker:'BOB-2026a016-(II-294)'},
] as const;

export function parseElorrioLibraryTechnician2026(indexHtml:string,pageHtml:string,pdfs:{text:string;sha256:string}[],now:string):Call {
  const indexLinks=linkList(load(indexHtml),'a[href]',INDEX);
  const $=load(pageHtml);
  const title=clean($('h3.ms-WPTitle').first().text());
  const pageLinks=linkList($,'a[href]',PAGE);
  if(!indexLinks.some(link=>link.url===PAGE&&link.title==='Técnico o técnica de Biblioteca')||title!=='Técnico o técnica de Biblioteca'||pdfs.length!==DOCUMENTS.length)
    throw new Error('Elorrio library technician listing changed');
  const documents=DOCUMENTS.map((doc,i)=>{
    const url=DOCUMENT_ROOT+doc.name;
    const pdf=pdfs[i];
    if(!pageLinks.some(link=>link.url===url)||pdf.sha256!==doc.sha256||!clean(pdf.text).includes(doc.marker)||!clean(pdf.text).includes('Ayuntamiento de Elorrio'))
      throw new Error(`Elorrio library technician document changed: ${doc.name}`);
    return {title:doc.title,url,kind:'bases' as const,checkedAt:now,sha256:pdf.sha256};
  });
  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'BOE-A-2026-962-library-technician');
  call.title=title;call.organization='Ayuntamiento de Elorrio';call.location='Elorrio';call.province='Bizkaia';
  call.category='Servicios';call.places=1;call.status='Cerrada';
  call.description='Una plaza de técnico/a de biblioteca por concurso-oposición de turno libre, anunciada en BOE-A-2026-962. El plazo histórico está cerrado. Consulta las bases originales y ambas correcciones para requisitos y temario; este conector no extrae esos datos ni cubre las otras tres plazas del mismo anuncio.';
  call.documents=documents;call.sourceHash=hash(indexHtml+pageHtml+pdfs.map(pdf=>pdf.sha256).join(''));
  return callSchema.parse(call);
}

export async function scrapeElorrioLibraryTechnician2026(client:OfficialClient,now:string):Promise<Call[]> {
  const index=await client.text(INDEX),page=await client.text(PAGE);
  const pdfs=[];
  for(const doc of DOCUMENTS)pdfs.push(await pdfText(client,DOCUMENT_ROOT+doc.name));
  return [parseElorrioLibraryTechnician2026(index,page,pdfs,now)];
}
