import {getCatalogueSnapshot} from '@/lib/db';
import {parseListQuery,selectCalls} from '@/lib/api/query';
import {apiJson,apiError} from '@/lib/api/http';
import type {CallSummary} from '@/lib/catalogue';
export {OPTIONS} from '@/lib/api/http';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{const query=parseListQuery(new URL(request.url).searchParams);const snapshot=await getCatalogueSnapshot(query.snapshot||undefined);const result=selectCalls(snapshot.calls,query);const calls=query.view==='summary'?result.calls.map(({id,title,organization,territory,province,location,category,group,status,deadline,isDemo}):CallSummary=>({id,title,organization,territory,province,location,category,group,status,deadline,isDemo})):result.calls;return apiJson({calls,pagination:{...result.pagination,snapshot:snapshot.token}});}catch(error){return apiError(error);}}
