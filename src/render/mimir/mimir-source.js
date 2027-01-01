// Mimir sky and HDR display with an independent alternate sky.
import './astra-backdrop.js';
const MIMIR_ATMOSPHERE_VIEW = `
struct OpticalView {
  vp:mat4x4f, eye:vec4f, right:vec4f, up:vec4f, forward:vec4f, output:vec4f,
  artistic:vec4f, motion:vec4f, ambient:vec4f, keyColor:vec4f, lightDirection:vec4f,
  veil:vec4f, weather:vec4f, boundary:vec4f, fieldA:vec4f, fieldB:vec4f, fieldC:vec4f, fieldD:vec4f
};
fn viewRay(uv:vec2f,o:OpticalView)->vec3f{
 let ndc=vec2f(2.*uv.x-1.,1.-2.*uv.y);
 return normalize(o.forward.xyz+ndc.x*o.right.xyz*o.right.w*o.up.w+ndc.y*o.up.xyz*o.up.w);
}
`;
const MIMIR_ATMOSPHERE = MIMIR_ATMOSPHERE_VIEW + globalThis.AstraBackdrop.shader + `
@group(0) @binding(0) var<uniform> o:OpticalView;
struct SkyV { @builtin(position) clip:vec4f, @location(0) uv:vec2f };
@vertex fn skyVertex(@builtin(vertex_index) i:u32)->SkyV {
 let p=vec2f(f32((i<<1u)&2u),f32(i&2u));
 return SkyV(vec4f(p*2.-1.,0.,1.),vec2f(p.x,1.-p.y));
}
fn h(p:vec3f)->f32 { return fract(sin(dot(p,vec3f(127.1,311.7,74.7)))*43758.5453); }
fn n(p:vec3f)->f32 {
 let i=floor(p);let q=fract(p);let u=q*q*(3.-2.*q);
 let a=mix(h(i),h(i+vec3f(1.,0.,0.)),u.x);
 let b=mix(h(i+vec3f(0.,1.,0.)),h(i+vec3f(1.,1.,0.)),u.x);
 let c=mix(h(i+vec3f(0.,0.,1.)),h(i+vec3f(1.,0.,1.)),u.x);
 let d=mix(h(i+vec3f(0.,1.,1.)),h(i+vec3f(1.,1.,1.)),u.x);
 return mix(mix(a,b,u.y),mix(c,d,u.y),u.z);
}
@fragment fn skyFragment(v:SkyV)->@location(0) vec4f{
 let r=viewRay(v.uv,o);
 let t=o.eye.w*o.weather.x;
 let scale=o.veil.w;
 let q=r*scale+vec3f(t*.21,-t*.12,t*.16);
 let a=n(q*.59+3.1);
 let b=n(q*1.48+vec3f(a*2.1,9.0,-a));
 let f=.61*a+.28*b+.11*n(q*3.2-a*1.3);
 let haze=pow(1.-abs(r.y),2.2);
 let axis=normalize(o.lightDirection.xyz);
 let light=max(0.,dot(r,axis));
 let fabric=abs(sin(dot(r,vec3f(4.5,3.3,-2.8))+2.3*f+t));
 let bands=smoothstep(.28,.76,f*.74+fabric*.26);
 let diffuse=o.ambient.rgb*(.69+.55*haze+.20*a)+o.veil.rgb*(.065+.12*haze+.12*pow(light,4.));
 let edgeFold=smoothstep(.30,.72,.54*a+.28*b+.18*n(q*2.3+vec3f(8.,0.,3.)));
 let cloud=bands*edgeFold*(.17+1.02*f)*o.weather.y*(.42+.66*o.weather.z);
 let detail=o.veil.rgb*cloud+o.keyColor.rgb*pow(max(0.,cloud*.95),2.7)*.43;
 let nebula=diffuse+detail+o.keyColor.rgb*.041*pow(light,8.);
 return vec4f(astraExterior(r,nebula),0.);
}
`;
const MIMIR_SHOW = `
@group(0) @binding(0) var source:texture_2d<f32>;
@group(0) @binding(1) var lin:sampler;
@group(0) @binding(2) var<uniform> grading:vec4f;
@group(0) @binding(3) var opaqueScene:texture_2d<f32>;
@group(0) @binding(4) var surfaceClass:texture_2d<f32>;
struct P{@builtin(position) clip:vec4f,@location(0) uv:vec2f};
@vertex fn full(@builtin(vertex_index) i:u32)->P{
 let p=vec2f(f32((i<<1u)&2u),f32(i&2u));return P(vec4f(p*2.-1.,0.,1.),vec2f(p.x,1.-p.y));
}
@fragment fn display(p:P)->@location(0) vec4f{
 let size=vec2i(textureDimensions(surfaceClass));
 let pixel=clamp(vec2i(p.uv*vec2f(size)),vec2i(0),size-1);
 let mask=textureLoad(surfaceClass,pixel,0).g;
 let clean=mask>.35&&mask<.65;
 if(clean){
   let x=max(vec3f(0),textureLoad(opaqueScene,pixel,0).rgb)*1.21;
   let a=clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),vec3f(0),vec3f(1));
   return vec4f(pow(a,vec3f(1./2.2)),1.);
 }
 let c=max(vec3f(0),textureSampleLevel(source,lin,p.uv,0).rgb);
 let axis=normalize(vec3f(1.));let turn=grading.x;
 let rot=c*cos(turn)+cross(axis,c)*sin(turn)+axis*dot(axis,c)*(1.-cos(turn));
 let rgb=max(vec3f(0.),mix(vec3f(dot(c,vec3f(.2126,.7152,.0722))),rot,grading.y));
 let x=rgb*1.21*exp2(grading.z);let a=clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),vec3f(0),vec3f(1));
 let vignette=1.-dot(p.uv-.5,p.uv-.5)*.26;
 let perceptual=pow(a,vec3f(1./2.2));
 return vec4f(clamp((perceptual-.5)*grading.w+.5,vec3f(0.),vec3f(1.))*vignette,1);
}`;

export { MIMIR_ATMOSPHERE_VIEW, MIMIR_ATMOSPHERE, MIMIR_SHOW };
