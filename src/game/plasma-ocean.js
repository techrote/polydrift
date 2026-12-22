// Shared travelling-wave modes for visible geometry and the contact model.
// Units: metre, radian/metre, radian/second. No FFT readback or visual-only collisions.
export const PLASMA_MODES=Object.freeze([
  Object.freeze([.46,.141,.205,.82,0]),
  Object.freeze([.255,-.337,.160,-1.19,1.6]),
  Object.freeze([.124,.428,.268,1.53,2.3]),
  Object.freeze([.082,.221,-.483,-1.66,.5]),
]);
export function ocean(x,z,t){
  let y=0,dx=0,dz=0,dy=0;
  for(const [amp,kx,kz,w,p] of PLASMA_MODES){
    const a=x*kx+z*kz+t*w+p, v=amp*Math.cos(a);
    y+=amp*Math.sin(a);dx+=v*kx;dz+=v*kz;dy+=v*w;
  }
  return {y,dx,dz,dy};
}
const lit=(n)=>Number.isInteger(n)?n.toFixed(1):String(n);
export const OCEAN_WGSL=`
fn plasmaOcean(p:vec2f,t:f32)->vec3f {
 var h=vec3f(0.);
 ${PLASMA_MODES.map(([a,x,z,w,d],i)=>`let p${i}=dot(p,vec2f(${lit(x)},${lit(z)}))+t*${lit(w)}+${lit(d)};
 h+=${lit(a)}*vec3f(sin(p${i}),cos(p${i})*${lit(x)},cos(p${i})*${lit(z)});`).join('\n')}
 return h;
}
`;
