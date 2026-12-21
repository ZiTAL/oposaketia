import {getSourceReports} from '@/lib/db';
import {sources} from '../../../../../scripts/sources';
import {recurringSourceIds} from '../../../../../scripts/recurring-sources';
import {apiJson,apiError} from '@/lib/api/http';
export {OPTIONS} from '@/lib/api/http';
export const dynamic='force-dynamic';
export async function GET(){try{const reports=await getSourceReports();const recurring=new Set<string>(recurringSourceIds);return apiJson({sources:sources.map(source=>{const report=reports.find(item=>item.id===source.id);return {...source,refreshMode:recurring.has(source.id)?'recurring':source.id==='beaz'?'manual':'archive',report:report?{last_success:report.last_success,status:report.status,count:report.count,attemptedAt:report.attemptedAt,warningCount:report.warningCount}:null};})});}catch(error){return apiError(error);}}
