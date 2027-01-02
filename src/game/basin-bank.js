import {intakeShelf} from './basin-intake-shelf.js';
// Foundry's optional outer-left coast/brake bank: climb, then flow back to
// the service gantry. Shared course-space height/gradient, no speed award.
export const FOUNDRY_BANK=Object.freeze({from:7656,crest:7745,edge:7790,to:7885,inner:-10,outer:-22,height:3.1});
const ZERO=Object.freeze({height:0,along:0,across:0,deck:0});
const smooth=t=>t*t*(3-2*t), gradient=t=>6*t*(1-t);
export function foundryBank(s,x){
  const {from,crest,edge,to,inner,outer,height}=FOUNDRY_BANK;
  if(s<=from||s>=to||x>=inner)return ZERO;
  const u=s<crest?(s-from)/(crest-from):s>edge?(to-s)/(to-edge):1;
  const v=Math.min(1,(inner-x)/(inner-outer));
  const a=smooth(u),b=smooth(v);
  return {height:height*a*b,along:height*(u<1?gradient(u)*(s<crest?1/(crest-from):-1/(to-edge)):0)*b,
    across:height*a*(v<1?-gradient(v)/(inner-outer):0),deck:a*b};
}
export function basinBank(route,s,x){
  return route.basinFoundryBank?foundryBank(s,x):route.basinShelf?intakeShelf(s,x):ZERO;
}
