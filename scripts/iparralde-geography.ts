import municipalities from '../docs/inventory/municipalities.json';
import {normalize} from '../src/lib/catalogue';
import {type Province,iparraldeProvinces} from '../src/lib/geography';

const words=(value:string)=>normalize(value).replace(/[^a-z0-9]+/g,' ').trim();
const communes=municipalities.filter(item=>item.territory==='País Vasco francés');

export function iparraldeProvince(town:string):Province|null{
  const commune=communes.find(item=>words(item.name)===words(town));
  return commune&&iparraldeProvinces.some(province=>province===commune.province)?commune.province as Province:null;
}

const townVariants=(name:string)=>{
  const town=words(name);
  const variants=[town];
  if(town.startsWith('saint '))variants.push('st '+town.slice(6));
  if(town.startsWith('sainte '))variants.push('ste '+town.slice(7));
  return variants;
};
const tokenPattern=(value:string)=>new RegExp(`(?:^|\\s)${value}(?=\\s|$)`);
const streetPattern=(value:string)=>new RegExp(`(?:^|\\s)(?:rue|avenue|boulevard|chemin|route|place|impasse|allee|allees|quai|cours|passage|parking)\\s+(?:de\\s+|du\\s+|des\\s+|d\\s+)?${value}$`);

export function iparraldeWorkplaceTown(workplace:string):string|null{
  const address=words(workplace).replace(/\s+france$/,'').replace(/\s+cedex(?:\s+\d+)?$/,'').replace(/\s+pyrenees atlantiques$/,'').replace(/\s+64$/,'');
  const variants=new Map(communes.map(item=>[item.name,townVariants(item.name)]));
  const withPostcode=/(?:^|\s)\d{5}(?:\s|$)/.test(address);
  if(withPostcode){
    const matches=communes.filter(item=>(variants.get(item.name)??[]).some(variant=>new RegExp(`\\b64\\d{3} ${variant}$`).test(address)));
    return matches.length===1?matches[0].name:null;
  }
  const matches=communes.filter(item=>(variants.get(item.name)??[]).some(variant=>tokenPattern(variant).test(address)));
  if(matches.length!==1)return null;
  const town=matches[0],townTokens=variants.get(town.name)??[];
  if(!townTokens.some(variant=>new RegExp(`(?:^|\\s)${variant}$`).test(address)&&!streetPattern(variant).test(address)))return null;
  return town.name;
}
