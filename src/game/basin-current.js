// Local, signposted transverse current for Crosscurrent Slalom only.
export const CURRENT_BANDS=Object.freeze([
  {from:155,to:248,sign:1},
  {from:287,to:387,sign:-1},
  {from:427,to:540,sign:1},
].map(Object.freeze));
export function currentAt(s){
  for(const {from,to,sign} of CURRENT_BANDS){
    if(s<=from||s>=to)continue;
    const t=Math.min(1,(s-from)/21,(to-s)/19);
    return sign*44*t*t*(3-2*t);
  }
  return 0;
}
