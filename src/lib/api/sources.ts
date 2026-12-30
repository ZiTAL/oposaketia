import {InvalidQuery} from './query';
import type {PublicSource,SourceSummary} from './contracts';
import type {getSourceReports} from '../db';
import {sources} from '../../../scripts/sources';
import {recurringSourceIds} from '../../../scripts/recurring-sources';

export const maxSourceIds=50;
const sourceIds=new Set<string>(sources.map(source=>source.id));
const recurring=new Set<string>(recurringSourceIds);
type Reports=Awaited<ReturnType<typeof getSourceReports>>;

export function parseSourceQuery(params:URLSearchParams){
 const views=params.getAll('view');
 if(views.length>1)throw new InvalidQuery('Parameter view cannot be repeated');
 const view=views[0]??'full';
 if(view!=='full'&&view!=='summary')throw new InvalidQuery('Invalid view');
 const ids=[...new Set(params.getAll('id'))];
 if(ids.length>maxSourceIds)throw new InvalidQuery(`id cannot select more than ${maxSourceIds} sources`);
 if(ids.some(id=>!sourceIds.has(id)))throw new InvalidQuery('Invalid value for id');
 return {view:view as 'full'|'summary',ids};
}

function refreshMode(id:string):PublicSource['refreshMode']{
 return recurring.has(id)?'recurring':id==='beaz'?'manual':'archive';
}
export function summarizeSources(ids:string[]):SourceSummary[]{
 return selected(ids).map(({id,name})=>({id,name,refreshMode:refreshMode(id)}));
}
export function describeSources(ids:string[],reports:Reports):PublicSource[]{
 const byId=new Map(reports.map(({id,...report})=>[id,report]));
 return selected(ids).map(source=>({...source,refreshMode:refreshMode(source.id),report:byId.get(source.id)??null}));
}
function selected(ids:string[]){return ids.length?sources.filter(source=>ids.includes(source.id)):sources;}
