'use client';
import {useId,useState} from 'react';
import {normalize} from '@/lib/catalogue';
import {useLocale} from '../i18n';
export function CheckboxFilter<T extends string>({legend,choices,selected,onChange,ready,allLabel='Todas',searchable=false}:{legend:string;choices:readonly T[];selected:readonly T[];onChange:(values:T[])=>void;ready:boolean;allLabel?:string;searchable?:boolean}){
 const {t}=useLocale();const groupId=useId();const [search,setSearch]=useState('');
 const matching=searchable?choices.filter(value=>selected.includes(value)||normalize(t(value)).includes(normalize(search.trim()))).sort((a,b)=>Number(selected.includes(b))-Number(selected.includes(a))):choices;
 const visible=searchable?matching.slice(0,search.trim()?50:Math.max(12,selected.length)):matching;
 return <fieldset className="province-filter" disabled={!ready}><legend>{t(legend)}</legend>{searchable&&<label className="filter-search-label" htmlFor={`${groupId}-search`}>{t('Filtrar opciones')}<input id={`${groupId}-search`} className="filter-search" type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder={t('Escribe para buscar…')}/></label>}<div className="province-options"><button type="button" aria-pressed={!selected.length} className={!selected.length?'province-all selected':'province-all'} onClick={()=>onChange([])}>{t(allLabel)}</button>{visible.map((value,index)=><label htmlFor={`${groupId}-${index}`} key={value} className={`province-choice ${selected.includes(value)?'selected':''}`}><input id={`${groupId}-${index}`} name={legend} value={value} type="checkbox" checked={selected.includes(value)} onChange={event=>onChange(event.target.checked?[...selected,value]:selected.filter(item=>item!==value))}/><span>{t(value==='Sin concretar'?'Ámbito general / sin concretar':value)}</span></label>)}</div>{searchable&&matching.length>visible.length&&<p className="filter-more">{t('Escribe para ver más opciones')}</p>}</fieldset>;
}
