'use client';
import {CatalogueProgress} from './catalogue-progress';
export function ApiState({loading,error,retry}:{loading:boolean;error:boolean;retry:()=>void}){
 return <CatalogueProgress loaded={0} total={null} loading={loading} error={error} retry={retry} label="Carga de fuentes"/>;
}
