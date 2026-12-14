import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,linkList,pdfText,stableId} from './shared';

const SOURCE='ziortza-bolibar-museum-2019';
export const INDEX='https://www.ziortza-bolibar.eus/es-ES/Ayuntamiento/EmpleoPublico/Paginas/default.aspx';
export const PAGE='https://www.ziortza-bolibar.eus/es-ES/Ayuntamiento/EmpleoPublico/Paginas/Tecnicaomediointerinao.aspx';
export const BASES='https://www.ziortza-bolibar.eus/es-ES/Ayuntamiento/EmpleoPublico/2019_Tecnica_medio_interina/01_Bases.pdf';
export const TEMARIO='https://www.ziortza-bolibar.eus/es-ES/Ayuntamiento/EmpleoPublico/2019_Tecnica_medio_interina/02_Temario.pdf';

export function parseZiortzaBolibarMuseum2019(index:string,page:string,now:string):Call{
  if(!linkList(load(index),'a[href]',INDEX).some(link=>link.url===PAGE&&link.title==='2019 Técnica/o medio interina/o'))
    throw new Error('Ziortza-Bolibar museum call is missing from the municipal employment index');
  const $=load(page);
  if(clean($('h3.ms-WPTitle').first().text())!=='Técnica/o medio interina/o')
    throw new Error('Ziortza-Bolibar museum call title changed');
  const links=linkList($,'td.CSPFileName a[href]',PAGE);
  if(![BASES,TEMARIO].every(url=>links.some(link=>link.url===url)))
    throw new Error('Ziortza-Bolibar museum bases or syllabus is missing');
  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'2019-museo-simon-bolivar-tecnico-medio-interino');
  call.title='Técnica/o medio interina/o del Museo Simón Bolívar';
  call.organization='Ayuntamiento de Ziortza-Bolibar';call.location='Ziortza-Bolibar';call.province='Bizkaia';
  call.category='Servicios';call.group='A2';call.places=1;
  call.deadline=null;call.status='Cerrada';
  call.description='Convocatoria de 2019, de turno libre y concurso-oposición, para una plaza interina de técnica/o medio del Museo Simón Bolívar. El expediente municipal incluye resultados y nombramiento; la inscripción está cerrada. Consulta las bases y el temario oficiales para los requisitos y el programa.';
  call.documents=[
    {title:'Bases de selección',url:BASES,kind:'bases',checkedAt:null,sha256:null},
    {title:'Temario',url:TEMARIO,kind:'temario',checkedAt:null,sha256:null},
  ];
  call.sourceHash=hash(index+page);
  return callSchema.parse(call);
}

export async function scrapeZiortzaBolibarMuseum2019(client:OfficialClient,now:string):Promise<Call[]>{
  const call=parseZiortzaBolibarMuseum2019(await client.text(INDEX),await client.text(PAGE),now);
  for(const doc of call.documents){
    const pdf=await pdfText(client,doc.url);
    const content=clean(pdf.text);
    if(doc.kind==='bases'&&(!content.includes('AYUNTAMIENTO DE ZIORTZA- BOLIBAR')||!content.includes('SIMÓN BOLÍVAR MUSEOA')||!content.includes('concurso- oposición')))
      throw new Error('Ziortza-Bolibar museum bases identity changed');
    if(doc.kind==='temario'&&!content.includes('GAI ZERRENDA / TEMARIO'))
      throw new Error('Ziortza-Bolibar museum syllabus identity changed');
    doc.checkedAt=now;doc.sha256=pdf.sha256;
  }
  return [callSchema.parse(call)];
}
