import {
  AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry, Color, Line, LineBasicMaterial,
  Mesh, MeshStandardMaterial, PerspectiveCamera, PointLight, Scene, WebGLRenderer
} from "../intro-quant-pytorch/vendor/three.module.min.js";

export function drawBooth(container) {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.4));
  const scene = new Scene();
  scene.background = new Color(0x100507);
  const camera = new PerspectiveCamera(40, 1, .1, 60);
  camera.position.set(1.1, .6, 10.25);
  camera.lookAt(0, 0, 0);
  const fallback = container.querySelector(".booth-mark");
  const wood = new MeshStandardMaterial({ color: 0x251012, roughness: .95 });
  const lip = new MeshStandardMaterial({ color: 0x421d17, roughness: .85 });
  const red = new PointLight(0x9c190e, 35, 14, 1.5);
  red.position.set(-2, 1, -2);
  const candle = new PointLight(0xffb451, 21, 14, 1.7);
  candle.position.set(4.1, -.8, 3.2);
  scene.add(new AmbientLight(0x8f5a55, 1.25), red, candle);

  function beam(x, y, z, w, h, d, material, tilt=0) {
    const piece = new Mesh(new BoxGeometry(w,h,d),material);
    piece.position.set(x,y,z);
    piece.rotation.z = tilt;
    scene.add(piece);
  }
  for (const x of [-4.2,4.2]) {
    beam(x,0,.1,.5,6,1.1,wood);
    beam(x*.95,0,.42,.16,5.5,.4,lip);
  }
  for (const y of [-2.76,2.76]) {
    beam(0,y,.14,8.5,.49,.94,wood);
    beam(0,y*.92,.46,8,.12,.37,lip);
  }
  for (let x=-3.8;x<4;x+=.5) {
    for (let y=-2.35;y<2.6;y+=.5) {
      beam(x,y,.03,.41,.057,.17,wood,Math.PI/4);
      beam(x,y,.03,.41,.057,.17,wood,-Math.PI/4);
    }
  }
  for (let i=0;i<9;i++) {
    const y=-2.15 + .54*i;
    beam(0,y,-.2,8.1,.044,.18,lip);
  }
  beam(0,0,-1.65,7.8,4.8,.1,new MeshStandardMaterial({color:0x2c0405,roughness:1}));
  const points=new Float32Array(256*3);
  const shape=new BufferGeometry();
  const position=new BufferAttribute(points,3);
  shape.setAttribute("position",position);
  const signal=new Line(shape,new LineBasicMaterial({color:0xe15337}));
  signal.frustumCulled=false;
  scene.add(signal);
  renderer.domElement.setAttribute("aria-hidden","true");
  container.append(renderer.domElement);
  fallback.hidden=true;
  const quiet=matchMedia("(prefers-reduced-motion: reduce)");
  let current;
  let lost=false;
  renderer.domElement.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    lost=true;
    renderer.domElement.hidden=true;
    fallback.hidden=false;
  });
  renderer.domElement.addEventListener("webglcontextrestored", () => {
    lost=false;
    renderer.domElement.hidden=false;
    fallback.hidden=true;
    if(current) render(current);
  });
  function render(data) {
    current=data;
    if(lost) return;
    const [samples,predict,hit]=data;
    const flash=quiet.matches?0:hit;
    for(let i=0;i<256;i++){
      const u=i/255;
      points[i*3]=(u-.5)*7.5;
      points[i*3+1]=samples ? samples[i*2]*5.5 : predict(u*Math.PI*14)*.83;
      points[i*3+2]=-.43+flash*.82;
    }
    position.needsUpdate=true;
    red.intensity=36+flash*85;
    signal.material.color.setHex(flash>.3?0xff2400:0xe15337);
    renderer.render(scene,camera);
  }
  new ResizeObserver(() => {
    const width=container.clientWidth, height=container.clientHeight;
    if(!width||!height) return;
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    if(current) render(current);
  }).observe(container);
  return render;
}
