import * as THREE from 'three';
import {GLTFLoader} from './lib/addons/loaders/GLTFLoader.js';

const SCENES = {
  ferris:   {title:'The Ferris Wheel', ride:true,  size:0.31},
  chair:    {title:'A Familiar Image', ride:false, size:0.42},
  train:    {title:'The Wooden Train', ride:false, size:0.34},
};
const id = new URLSearchParams(location.search).get('s');
const name = SCENES[id] ? id : 'ferris';
const S = SCENES[name];
const $ = i => document.getElementById(i);
$('sub').textContent = S.title;

const uniforms = {
  uT:{value:0}, uFade:{value:new THREE.Vector2(.8,1.2)}, uExt:{value:1}, uRide:{value:S.ride?1:0},
  uMode:{value:['carousel','ferris','chair','train'].indexOf(name)},
  uPx:{value:800}, uAmp:{value:S.ride?.008:.0022}, uCx:{value:0}, uFloor:{value:-.5}, uH:{value:1},
  uSize:{value:{carousel:0.0055,ferris:0.0040,chair:0.0024,train:0.0027}[name]},
};

const material = new THREE.ShaderMaterial({
  uniforms, transparent:true, depthWrite:true,
  vertexShader:`
    uniform float uT,uExt,uRide,uMode,uPx,uSize,uAmp,uCx,uFloor,uH; uniform vec2 uFade;
    attribute vec3 rgb; attribute float flag;
    varying vec3 vC; varying float vA;
    float h(float n){return fract(sin(n)*43758.5453);}
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    vec3 pastel(float x){   // gold -> rose -> periwinkle -> gold
      x = fract(x)*3.;
      vec3 a=vec3(1.,.84,.60), b=vec3(.98,.68,.76), c=vec3(.68,.78,1.);
      return x<1. ? mix(a,b,x) : x<2. ? mix(b,c,x-1.) : mix(c,a,x-2.);
    }
    void main(){
      vec3 home = position*uExt;
      float id=float(gl_VertexID), r1=h(id*.017+1.), r2=h(id*.031+2.), r3=h(id*.047+3.);
      if(uMode>.5 && uMode<1.5 && flag>.5 && length(home.xy)<.5 && abs(home.z)<.16) home.xy = rot(.12*sin(uT*.4))*home.xy;

      vec3 p = home - vec3(uCx,0.,0.);
      float up = clamp((p.y-uFloor)/uH, 0., 1.), rad = length(p.xz);
      float ground = (uRide>.5 && flag<.5) ? 1. : 0.;

      // arrival: one slow spiral that unwinds into the form, from the ground up
      float born = clamp((uT - .3 - up*2.6 - rad*.5 - r1*.35)/3.8, 0., 1.);
      born = born*born*born*(born*(born*6.-15.)+10.);
      float m = 1.-born;
      vec3 q = p;
      q.xz = rot(m*(3.2+up*1.4))*q.xz*(1.+m*.55);
      q.y = uFloor + (p.y-uFloor)*mix(1.,.12,m) + .05*uH*sin(rad*14.-uT*1.5)*m;
      q += (vec3(r1,r2,r3)-.5)*.06*uH*m;

      // formed: one shared breath, and ripples in a 1:2 harmony spreading from the heart
      vec3 heart = vec3(0., uFloor+uH*.5, 0.);
      vec3 d = q-heart; float dist = length(d)/uH;
      float ph = dist*11. - uT*1.57;
      float ripple = sin(ph) + .35*sin(2.*ph);
      q += normalize(d+1e-4)*ripple*uAmp*born*(1.-ground*.6);
      q = heart + (q-heart)*(1. + .012*sin(uT*.785)*born);
      if(ground>.5) q.y += .010*sin(rad*22.-uT*1.57);

      // a ring of light climbs through the form, lifting it softly
      float front = fract((uT-6.)/8.)*1.5 - .25;
      float band = uT>6. ? exp(-pow((up-front)*7.,2.)) : 0.;
      q.xz = rot(band*.16*(1.-ground))*q.xz*(1.+band*.05);

      // a few motes drift upward in a helix
      float mote = step(r2,.025)*smoothstep(5.,7.,uT);
      float life = fract(uT/8. + r3);
      if(mote>.5){
        q.xz = rot(life*2.4)*p.xz*(1.+life*.25);
        q.y = p.y + life*uH*.28;
      }
      q.y = max(q.y, uFloor-.01);
      q.x += uCx;

      vec3 base = rgb*(uMode>.5&&uMode<1.5?.9:1.05);
      vec3 tint = uRide>.5 ? pastel(up*.7 + dist*.3 - uT*.05) : vec3(1.,.94,.84);
      float lum = dot(base,vec3(.3,.59,.11));
      vec3 soft = tint*(.3+.85*lum);
      float glow = clamp(band*.75 + m*.85 + .10*max(sin(ph),0.)*born, 0., 1.);
      vC = mix(base, soft, glow*(uRide>.5?1.:.7)) + tint*band*.14;
      if(mote>.5) vC = tint*1.1;

      float far = length(home.xz);
      vA = ground>.5 ? .85*(1.-smoothstep(uFade.x,uFade.y,far))*smoothstep(-.58,-.53,home.y) : 1.;
      vA *= smoothstep(0.,1.6,uT+r1*.6);
      if(mote>.5) vA *= sin(3.14159*life)*.8;

      vec4 mv = modelViewMatrix*vec4(q,1.);
      float ws = length(modelMatrix[0].xyz);
      float sz = uSize*(.65+.8*r3)*(1.-.25*m+.25*band)*(ground>.5?.8:1.);
      if(mote>.5) sz *= 1.5;
      gl_PointSize = clamp(sz*ws*projectionMatrix[1][1]*uPx*.5/-mv.z, 1., 24.);
      gl_Position = projectionMatrix*mv;
    }
  `,
  fragmentShader:`
    varying vec3 vC; varying float vA;
    void main(){
      vec2 c=gl_PointCoord-.5; float d=dot(c,c);
      if(d>.25) discard;
      gl_FragColor=vec4(vC, vA*smoothstep(.25,.12,d));
    }`
});

let info=null;
async function loadCloud(){
  const meta = await (await fetch('./data/meta.json')).json();
  const {n,ext} = meta[name];
  const buf = await (await fetch(`./data/${name}.bin`)).arrayBuffer();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(buf,0,n*3),3,true));
  g.setAttribute('rgb', new THREE.BufferAttribute(new Uint8Array(buf,n*6,n*3),3,true));
  g.setAttribute('flag', new THREE.BufferAttribute(new Uint8Array(buf,n*9,n),1,false));
  uniforms.uExt.value = ext;
  info = meta[name];
  if(!S.ride){ uniforms.uCx.value = info.cx; uniforms.uFloor.value = info.ymin; uniforms.uH.value = Math.max(-2*info.ymin,.2); }
  const pts = new THREE.Points(g, material);
  pts.frustumCulled = false;
  return pts;
}

// The two children are the authored Blender animations (no point effect), shown in the tickets' black and white.
let mixer=null;
async function loadModel(){
  const gltf = await new GLTFLoader().loadAsync(`./models/${name}.glb`);
  const model = gltf.scene;
  model.traverse(o=>{
    if(!o.isMesh) return;
    o.frustumCulled = false;
    for(const m of [].concat(o.material)){
      m.metalness = 0; m.roughness = .85; m.metalnessMap = m.roughnessMap = null;
      m.onBeforeCompile = sh=>{ sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>',
        '#include <dithering_fragment>\n gl_FragColor.rgb = vec3(dot(gl_FragColor.rgb, vec3(.299,.587,.114)));'); };
    }
  });
  mixer = new THREE.AnimationMixer(model);
  gltf.animations.forEach(a=>mixer.clipAction(a).play());
  // fit: stand on y=0, centred, sized by height or (for the wide train set) by width
  mixer.setTime(0); model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model, true), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = 1/Math.max(size.y, size.x*.65);
  model.scale.setScalar(k); model.position.set(-c.x*k, -box.min.y*k, -c.z*k);
  const root = new THREE.Group(); root.add(model);
  return root;
}
const load = () => S.ride ? loadCloud() : loadModel();
function light(scene){
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555560, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(1,2,3); scene.add(sun);
}

// content -> turn (drag) -> tilt (stand/face) -> holder
function rig(cloud){
  const holder=new THREE.Group(), tilt=new THREE.Group(), turn=new THREE.Group();
  holder.add(tilt); tilt.add(turn); turn.add(cloud);
  return {holder,tilt,turn,cloud};
}
let t0=null, yaw=0, lastX=null;
addEventListener('pointerdown',e=>lastX=e.clientX);
addEventListener('pointerup',()=>lastX=null);
addEventListener('pointermove',e=>{ if(lastX!==null){ yaw+=(e.clientX-lastX)*.008; lastX=e.clientX; }});
$('replay').onclick=()=>{ t0=performance.now(); };

// The model stands on the ticket like a pop-up: its "up" is the ticket's surface normal.
function frame(r, onTicket){
  const t = window.__t ?? (t0===null?0:(performance.now()-t0)/1000);
  if(onTicket){ r.tilt.rotation.x = Math.PI/2; r.tilt.position.set(0,-0.03,0.005); }
  if(!S.ride){
    mixer.setTime(t);
    let a = Math.min(t/1.5,1); a = a*a*(3-2*a);          // rises gently onto the ticket
    const sc = S.size*(onTicket?1:.78);
    r.turn.scale.setScalar(sc*(0.15+0.85*a));
    r.turn.rotation.y = yaw + (name==='train'?Math.PI:0) + Math.sin(t*.22)*.3;
    if(!onTicket){ r.tilt.rotation.x = 0.16; r.tilt.position.set(0, -sc*.5, 0); }
    return;
  }
  uniforms.uT.value = t;
  if(onTicket) uniforms.uFade.value.set(.56,.8);
  let k = Math.min(Math.max((t-3.5)/4,0),1); k=k*k*(3-2*k);
  const scale = S.size*(0.6+0.4*k)*(onTicket?1:2.6);     // wide shot, then push in
  r.cloud.position.set(0, .5, 0);
  r.turn.scale.setScalar(scale);
  r.turn.rotation.y = yaw + Math.sin(t*.12)*.5;
  if(!onTicket){ r.tilt.rotation.x = 0.16; r.tilt.position.set(0, -scale*.45, 0); }
}

async function startAR(){
  const {MindARThree} = await import('./lib/mindar-image-three.prod.js');
  const mindar = new MindARThree({container:$('stage'), imageTargetSrc:`./targets/${name}.mind`,
    filterMinCF:0.0001, filterBeta:0.01, uiScanning:'no', uiLoading:'no', uiError:'no'});
  const {renderer,scene,camera} = mindar;
  const cloud = await load();
  light(scene);
  const r = rig(cloud);
  const anchor = mindar.addAnchor(0);
  anchor.group.add(r.holder);
  let seen=false;
  anchor.onTargetFound=()=>{ $('hint').textContent=''; if(!seen){seen=true;t0=performance.now();} };
  anchor.onTargetLost=()=>{ $('hint').textContent='Point your camera back at the ticket'; };
  await mindar.start();
  $('hint').textContent='Point your camera at the ticket';
  renderer.setAnimationLoop(()=>{
    uniforms.uPx.value = renderer.domElement.height;
    frame(r,true); renderer.render(scene,camera);
  });
}

async function startViewer(){
  const renderer=new THREE.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  $('stage').appendChild(renderer.domElement);
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(40,1,.01,50);
  const fit=()=>{ renderer.setSize(innerWidth,innerHeight); camera.aspect=innerWidth/innerHeight;
    const need = S.ride?1.25:0.55, tan=Math.tan(20*Math.PI/180);
    camera.position.set(0,0,Math.max(need/(2*tan*camera.aspect), (S.ride?1.15:0.45)/(2*tan)));
    camera.updateProjectionMatrix(); uniforms.uPx.value=renderer.domElement.height; };
  addEventListener('resize',fit); fit();
  const r=rig(await load()); light(scene); scene.add(r.holder);
  t0=performance.now();
  renderer.setAnimationLoop(()=>{ frame(r,false); renderer.render(scene,camera); });
}

async function run(fn){
  $('go').disabled=$('nocam').disabled=true; $('sub').textContent='Gathering the memory…';
  try{
    await fn(); $('start').style.display='none'; $('bar').style.display='flex';
  }catch(e){
    console.error(e);
    $('go').disabled=$('nocam').disabled=false;
    $('sub').textContent='The camera could not open. Allow camera access, or watch without the ticket.';
  }
}
$('go').onclick=()=>run(startAR);
$('nocam').onclick=()=>run(startViewer);
