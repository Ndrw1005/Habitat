import * as T from 'three'

export type Treatment = {
  contact: number
  radius: number
  warmth: number
  saturation: number
  contrast: number
}
export const neutral: Treatment = { contact: 0, radius: 0.65, warmth: 0, saturation: 1, contrast: 1 }
export const daylight: Treatment = { ...neutral, contact: 0.9, contrast: 1.04, warmth: 0.1 }
export const treatments = {
  Natural: daylight,
  Neutral: neutral,
  'Warm print': { ...daylight, contact: 1.1, warmth: 0.65, saturation: 0.86, contrast: 1.1 },
  'Silver print': { ...daylight, contact: 1.25, warmth: 0, saturation: 0, contrast: 1.14 },
}
// Reconstruct view-space positions from the current sub-frustum. The
// nearest pair of slopes avoids normals crossing a depth discontinuity.
const vertexShader = `
varying vec2 texCoord;
void main(){
  texCoord=uv;
  gl_Position=vec4(position.xy,0.0,1.0);
}`
const contactShader = `
varying vec2 texCoord;
uniform sampler2D image;
uniform sampler2D depths;
uniform mat4 unproject;
uniform vec2 pixel;
uniform vec2 origin;
uniform float phase;
uniform float radius;
uniform float strength;
uniform float weight;
uniform float focal;
uniform float limitPx;
uniform bool perspectiveLens;

vec3 pointAt(vec2 uv) {
  vec4 clip=vec4(uv*2.-1., texture2D(depths,uv).x*2.-1., 1.);
  vec4 point=unproject*clip;
  return point.xyz/point.w;
}
vec3 slope(vec3 p,vec2 axis) {
  vec3 a=pointAt(texCoord+axis)-p;
  vec3 b=p-pointAt(texCoord-axis);
  return abs(a.z)<abs(b.z)?a:b;
}
float shade(){
  if(strength==0. || texture2D(depths,texCoord).x>=1.) return 1.;
  vec3 p=pointAt(texCoord);
  vec3 n=cross(slope(p,vec2(pixel.x,0.)),slope(p,vec2(0.,pixel.y)));
  if(dot(n,n)<1e-20) return 1.;
  n=normalize(n);
  float projected=radius*focal/(perspectiveLens?max(.001,-p.z):1.);
  float reach=min(limitPx,projected);
  if(reach<1.5)return 1.;
  // Rotate a spiral on each pass. Noise is indexed in full image pixels,
  // so the kernel on either side of a tile boundary is identical.
  float turn=fract(52.982*fract(dot(gl_FragCoord.xy+origin,vec2(.06711056,.00583715))));
  float angle=turn*6.283185307+phase;
  vec2 dir=vec2(cos(angle),sin(angle));
  mat2 rotate=mat2(-.73736888,.67549029,-.67549029,-.73736888);
  float occlusion=0.;
  for(int j=0;j<12;j++){
    dir=rotate*dir;
    float t=(float(j)+.5)/12.;
    vec2 coord=texCoord+dir*pixel*(1.25+(reach-1.25)*t*t);
    if(any(lessThan(coord,vec2(0.)))||any(greaterThan(coord,vec2(1.)))) continue;
    vec3 delta=pointAt(coord)-p;
    float distance2=dot(delta,delta);
    float facing=max(0.,(dot(n,delta)-.001)*inversesqrt(distance2+.000001)-.055);
    occlusion+=facing*max(0.,1.-distance2/(radius*radius));
  }
  return 1.-min(.76,strength*occlusion*(2.8/12.));
}
void main() {
  vec3 rgb=texture2D(image,texCoord).rgb;
  gl_FragColor=vec4(rgb*shade(),1.)*weight;
}`
export function accumulate(sample: T.WebGLRenderTarget, passes: number, t: Treatment, limitPx: number) {
  const uniforms = {
    image: { value: sample.texture },
    depths: { value: sample.depthTexture },
    unproject: { value: new T.Matrix4() },
    pixel: { value: new T.Vector2() },
    origin: { value: new T.Vector2() },
    phase: { value: 0 },
    radius: { value: t.radius },
    strength: { value: t.contact },
    weight: { value: 1 / passes },
    focal: { value: 1 },
    limitPx: { value: limitPx },
    perspectiveLens: { value: false },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: contactShader,
    toneMapped: false,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    blendEquation: T.AddEquation,
  })
  function update(
    camera: T.PerspectiveCamera | T.OrthographicCamera,
    x: number,
    y: number,
    pass: number,
  ) {
    uniforms.unproject.value.copy(camera.projectionMatrixInverse)
    uniforms.pixel.value.set(1 / sample.width, 1 / sample.height)
    uniforms.focal.value = 0.5 * sample.height * camera.projectionMatrix.elements[5]
    uniforms.perspectiveLens.value = camera instanceof T.PerspectiveCamera
    uniforms.origin.value.set(x, y)
    uniforms.phase.value = pass * 2.39996323
  }
  return { material, update }
}
export function develop(total: T.WebGLRenderTarget, t: Treatment) {
  return new T.ShaderMaterial({
    uniforms: {
      image: { value: total.texture },
      warmth: { value: t.warmth },
      saturation: { value: t.saturation },
      contrast: { value: t.contrast },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader,
    fragmentShader: `
  varying vec2 texCoord;
  uniform sampler2D image;
  uniform float warmth;
  uniform float saturation;
  uniform float contrast;
  void main(){
    vec3 hdr=texture2D(image,texCoord).rgb;
    gl_FragColor=vec4(hdr*exp2(warmth*vec3(.39,0.,-.55)),1.);
    #include <tonemapping_fragment>
    float luminance=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
    vec3 color=mix(vec3(luminance),gl_FragColor.rgb,saturation);
    gl_FragColor.rgb=clamp((color-.24)*contrast+.24,0.,1.);
    #include <colorspace_fragment>
  }`,
  })
}
