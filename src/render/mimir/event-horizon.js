// Independently written sky illustration. Not a Kerr/geodesic solver.
// View rays are in world space so the horizon holds still through steering.
export const EVENT_HORIZON_WGSL = /* wgsl */`
fn horizonHash(a:vec2f)->f32 {
 return fract(sin(dot(a,vec2f(129.13,67.31)))*21741.723);
}
fn horizonStars(d:vec3f)->vec3f {
 let p=vec2f(atan2(d.z,d.x)*98.,asin(clamp(d.y,-1.,1.))*91.);
 let id=floor(p);
 let k=horizonHash(id);
 let off=vec2f(horizonHash(id+13.7),horizonHash(id-8.42));
 let dv=fract(p)-(.19+.62*off);
 let pin=exp(-dot(dv,dv)*285.);
 return mix(vec3f(.20,.31,.59),vec3f(.65,.43,.25),off.y)
   *pin*smoothstep(.921,.999,k)*(.27+.58*off.x);
}
fn eventHorizon(r:vec3f, axis:vec3f, fogSky:vec3f, t:f32)->vec3f{
 let side=normalize(cross(vec3f(0.,1.,0.),axis));
 let up=normalize(cross(axis,side));
 let facing=dot(r,axis);
 let x=dot(r,side);let y=dot(r,up);
 let q=vec2f(x,y)/max(.25,facing);
 let radius=length(q);
 let uv=q+vec2f(q.y*.13,-q.x*.13);
 let ca=cos(.22);let sa=sin(.22);
 let p=vec2f(ca*uv.x+sa*uv.y,-sa*uv.x+ca*uv.y);
 let k=max(radius,.03);
 let warped=normalize(r+(side*x+up*y)*.0045/(k*k+.011)*smoothstep(.18,.4,facing));
 let dust=vec3f(.008,.004,.019)+fogSky*vec3f(.58,.36,.67);
 var sky=dust+horizonStars(warped);
 if(facing<.36){return sky;}
 let core=.118;
 let a=atan2(p.y,p.x);
 let flow=.5+.5*sin(a*6.6+p.x*54.-t*.48+1.45*sin(p.x*17.+a*3.));
 let radiusDisk=length(vec2f(p.x,p.y*4.6));
 let apron=smoothstep(.085,.148,radiusDisk)*(1.-smoothstep(.205,.4,radiusDisk));
 let striation=pow(.48+.52*sin(radiusDisk*115.+2.8*flow-t*.36),2.);
 let streak=exp(-abs(p.y)*24.)*apron*(.30+.62*striation);
 let boost=smoothstep(-.24,.29,-p.x);
 let orange=mix(vec3f(.68,.095,.025),vec3f(2.05,.86,.32),boost);
 let solar=orange*streak*(.68+.32*flow);
 let lip=.127+.009*cos(a*2.0+.9);
 let photon=exp(-pow((radius-lip)/.0043,2.))*(.41+.59*boost);
 let arcRadius=.165+.025*sin(a)*sin(a)+.009*cos(a*2.);
 let arc=exp(-pow((radius-arcRadius)/.014,2.))*pow(max(0.,p.y/max(radius,.0001)),1.6);
 let nearRim=exp(-pow((radius-.134)/.025,2.))*.13;
 let farSide=.2+.8*smoothstep(-.02,.052,p.y);
 let mask=smoothstep(core-.004,core+.002,radius);
 sky=(sky+orange*(photon+arc*.69+nearRim)+solar*farSide)*mask;
 // The near half crosses in front of the dark core; the far half is occulted.
 let inFront=(1.-smoothstep(-.058,-.018,p.y))*smoothstep(.043,.09,radiusDisk);
 sky+=solar*inFront*1.05;
 sky+=vec3f(.28,.07,.14)*exp(-k*9.)*mask*.52;
 return sky;
}
`;

