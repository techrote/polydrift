/** Intake Shelf: raised inside apron spliced into Rift to Tide before Reversal. */
export const INTAKE_SHELF = Object.freeze({from:6450,crest:6540,edge:6660,to:6760,inner:-5,outer:-18,height:7.5});
const ZERO=Object.freeze({height:0,along:0,across:0,deck:0});
const smooth=t=>t*t*(3-2*t), gradient=t=>6*t*(1-t);
export function intakeShelf(s,x) {
  const {from,crest,edge,to,inner,outer,height}=INTAKE_SHELF;
  if(s<=from||s>=to||x>=inner)return ZERO;
  const u=s<crest?(s-from)/(crest-from):s>edge?(to-s)/(to-edge):1;
  const v=Math.min(1,(inner-x)/(inner-outer));
  const longitudinal=smooth(u), lateral=smooth(v);
  const along=u<1?gradient(u)*(s<crest?1/(crest-from):-1/(to-edge)):0;
  const across=v<1?-gradient(v)/(inner-outer):0;
  return {height:height*longitudinal*lateral,along:height*along*lateral,
    across:height*longitudinal*across,deck:longitudinal*lateral};
}
export function intakeLead(s) {
  const points=[[6360,0],[6430,-8],[6500,-22],[6640,-22],[6720,-11],[6805,0]];
  if(s<points[0][0]||s>points.at(-1)[0])return 0;
  for(let i=1;i<points.length;i++){
    const [a,x]=points[i-1],[b,y]=points[i];
    if(s<=b)return x+(y-x)*smooth((s-a)/(b-a));
  }
  return 0;
}
