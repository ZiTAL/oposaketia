'use client';
import {useEffect, useRef, useState, useCallback} from 'react';
import {apiGet} from './api/client';
import {callSummaryListSchema} from './api/contracts';
import {loadCataloguePages, loadedCalls, type CatalogueSnapshot} from './catalogue-loading';
import type {CallSummary} from './catalogue';

type State = {calls:CallSummary[];loaded:number;total:number|null;loading:boolean;unavailable:boolean;partialError:boolean};
const initialState:State = {calls:[],loaded:0,total:null,loading:true,unavailable:false,partialError:false};

export function useCatalogue(){
 const [attempt,setAttempt]=useState(0);
 const [state,setState]=useState<State>(initialState);
 const snapshot=useRef<CatalogueSnapshot>({pages:new Map(),total:null,pageCount:null});
 useEffect(()=>{
  const controller=new AbortController();
  if(attempt===0)snapshot.current={pages:new Map(),total:null,pageCount:null};
  setState(previous=>({...previous,loading:true,unavailable:false,partialError:false}));
  // Pages arrive in the explorer's default order, so later pages append cards
  // instead of moving the ones the visitor is already using.
  const fetchPage=(page:number,token?:string)=>apiGet(`/calls?limit=200&view=summary&sort=status${page===1?'':`&page=${page}`}${token?`&snapshot=${token}`:''}`,callSummaryListSchema,controller.signal);
  const progress=()=>{
   if(controller.signal.aborted)return;
   const calls=loadedCalls(snapshot.current);
   setState({calls,loaded:calls.length,total:snapshot.current.total,loading:true,unavailable:false,partialError:false});
  };
  void loadCataloguePages(snapshot.current,fetchPage,progress,controller.signal).then(failed=>{
   if(controller.signal.aborted)return;
   const calls=loadedCalls(snapshot.current);
   setState({calls,loaded:calls.length,total:snapshot.current.total,loading:false,unavailable:failed.length>0&&calls.length===0,partialError:failed.length>0&&calls.length>0});
  }).catch(()=>{
   if(controller.signal.aborted)return;
   const calls=loadedCalls(snapshot.current);
   setState({calls,loaded:calls.length,total:snapshot.current.total,loading:false,unavailable:calls.length===0,partialError:calls.length>0});
  });
  return()=>controller.abort();
 },[attempt]);
 const retry=useCallback(()=>setAttempt(value=>value+1),[]);
 return {...state,retry};
}
