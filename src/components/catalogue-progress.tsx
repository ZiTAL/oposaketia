'use client';
import {useLocale} from './i18n';

export function CatalogueProgress({loaded,total,loading,error,retry,label='Carga del catálogo'}:{loaded:number;total:number|null;loading:boolean;error:boolean;retry:()=>void;label?:string}){
 const {t}=useLocale();
 if(!loading&&!error)return null;
 const percentage=total===null?null:total===0?100:Math.min(100,Math.floor(loaded/total*100));
 const description=total===null?t('Preparando información…'):t('{loaded} de {total} fichas cargadas',{loaded,total});
 return <aside className={`catalogue-progress${error?' catalogue-progress-error':''}`} title={description}>
   <div className="catalogue-progress-ring" role="progressbar" aria-label={t(label)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage??undefined} aria-valuetext={description}>
     <svg viewBox="0 0 64 64" aria-hidden="true"><circle className="catalogue-progress-track" cx="32" cy="32" r="27"/><circle className={percentage===null?'catalogue-progress-indeterminate':'catalogue-progress-value'} cx="32" cy="32" r="27" pathLength="100" strokeDasharray={`${percentage??25} 100`}/></svg>
     <span>{percentage===null?'…':`${percentage}%`}</span>
   </div>
   {error&&<div className="catalogue-progress-message" role="alert"><p>{loaded?t('La carga está incompleta. Se conservan las fichas visibles.'):t('No hemos podido cargar los datos.')}</p><button type="button" onClick={retry}>{t('Volver a intentar')}</button></div>}
 </aside>;
}
