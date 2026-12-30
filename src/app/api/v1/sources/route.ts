import {getSourceReports} from '@/lib/db';
import {describeSources,parseSourceQuery,summarizeSources} from '@/lib/api/sources';
import {apiJson,apiError} from '@/lib/api/http';
export {OPTIONS} from '@/lib/api/http';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{const {view,ids}=parseSourceQuery(new URL(request.url).searchParams);return apiJson({sources:view==='summary'?summarizeSources(ids):describeSources(ids,await getSourceReports())});}catch(error){return apiError(error);}}
