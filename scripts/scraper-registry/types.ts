import type {Call} from '../../src/lib/catalogue';
import type {OfficialClient} from '../scrapers/http';
export type ExtractorContext={client:OfficialClient;now:string;since:string;warn:(message:string)=>void};
export type Extractors=Record<string,()=>Promise<Call[]>>;
export type ExtractorFactory=(context:ExtractorContext)=>Extractors;
