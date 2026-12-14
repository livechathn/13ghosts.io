import { BufferAttribute, BufferGeometry, CanvasTexture, Color, PerspectiveCamera, Points, Scene, ShaderMaterial, WebGLRenderer } from "./vendor/three.module.min.js";

const element = document.querySelector(".quant-glyph-field");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
try {
  const renderer = new WebGLRenderer({ alpha:true, antialias:false, powerPreference:"low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1,1.45));
  const scene = new Scene();
  const camera = new PerspectiveCamera(44,1,.1,30);
  camera.position.z=7.5;
  const glyphs = [..."收益率张量回归rΣλμσθ∆∂01<>/"];
  const tile = 48, columns = 8, rows = Math.ceil(glyphs.length / columns);
  const atlas = document.createElement("canvas");
  atlas.width=tile*columns; atlas.height=tile*rows;
  const context=atlas.getContext("2d");
  context.fillStyle="white";
  context.font="600 36px ui-monospace, system-ui";
  context.textAlign="center";
  context.textBaseline="middle";
  glyphs.forEach((glyph,i)=>context.fillText(glyph,(i%columns+.5)*tile,(Math.floor(i/columns)+.51)*tile));
  const texture=new CanvasTexture(atlas);
  texture.flipY=false;

  const count=320;
  const coords=new Float32Array(count*3);
  const indices=new Float32Array(count);
  const seeds=new Float32Array(count);
  for(let i=0;i<count;i++){
    const angle=i*2.39996323;
    const u=(i+.5)/count;
    const phi=2*u-1;
    const disk=Math.sqrt(1-phi*phi);
    const shape=i%5===0 ? 2.35+u*.37 : 1.40+.21*Math.sin(i*3.21);
    coords[i*3]=Math.cos(angle)*disk*shape*1.4;
    coords[i*3+1]=Math.sin(angle)*disk*shape*.91;
    coords[i*3+2]=phi*shape*.8;
    indices[i]=i%glyphs.length;
    seeds[i]=u;
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute("position",new BufferAttribute(coords,3));
  geometry.setAttribute("glyph",new BufferAttribute(indices,1));
  geometry.setAttribute("seed",new BufferAttribute(seeds,1));
  const uniforms={glyphs:{value:texture}, cols:{value:columns}, rows:{value:rows}, tick:{value:0},
    impact:{value:0}, ratio:{value:renderer.getPixelRatio()}, green:{value:new Color("#bd515f")}, red:{value:new Color("#E10600")}};
  const material=new ShaderMaterial({transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      attribute float glyph, seed; uniform float tick, impact, ratio;
      varying float vGlyph, vSeed, depth;
      void main(){
        vec3 p=position;
        p.xz=mat2(cos(tick*.11),sin(tick*.11),-sin(tick*.11),cos(tick*.11))*p.xz;
        p*=1.+impact*.08*(.4+seed);
        p.y+=.12*sin(tick*.6+seed*15.);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        depth=clamp((p.z+2.)*.25,0.,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(ratio*(70.+seed*60.)/-mv.z,6.,29.);
        vGlyph=glyph; vSeed=seed;
      }`,
    fragmentShader:`
      uniform sampler2D glyphs; uniform float cols, rows, impact;
      uniform vec3 green, red;
      varying float vGlyph, vSeed, depth;
      void main(){
        vec2 origin=vec2(mod(vGlyph,cols),floor(vGlyph/cols));
        vec2 uv=(origin+gl_PointCoord)/vec2(cols,rows);
        float mask=texture2D(glyphs,uv).a;
        if(mask<.025) discard;
        vec3 color=mix(green,vec3(.96,.62,.72),depth*.46);
        color=mix(color,red,impact*smoothstep(.36,.83,vSeed));
        gl_FragColor=vec4(color,mask*(.26+.63*depth));
      }`
  });
  const field=new Points(geometry,material);
  scene.add(field);
  renderer.domElement.setAttribute("aria-hidden","true");
  element.append(renderer.domElement);
  let shown=false, last=0, raf=0, lost=false;

  function draw(now){
    if(lost) return;
    uniforms.tick.value=reduced.matches ? 0 : now/1000;
    renderer.render(scene,camera);
  }
  function loop(now){
    raf=0;
    if(!shown||document.hidden||reduced.matches||lost) return;
    if(now-last>=40){ draw(now); last=now; }
    raf=requestAnimationFrame(loop);
  }
  function refresh(){
    if(raf) cancelAnimationFrame(raf);
    draw(performance.now());
    if(shown&&!document.hidden&&!reduced.matches&&!lost) raf=requestAnimationFrame(loop);
  }
  new ResizeObserver(()=>{
    const w=element.clientWidth,h=element.clientHeight;
    if(!w||!h) return;
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
    refresh();
  }).observe(element);
  new IntersectionObserver(([observation])=>{shown=observation.isIntersecting;refresh();}).observe(element);
  document.addEventListener("visibilitychange",refresh);
  reduced.addEventListener("change",refresh);
  renderer.domElement.addEventListener("webglcontextlost",event=>{
    event.preventDefault();
    lost=true; renderer.domElement.hidden=true;
  });
  renderer.domElement.addEventListener("webglcontextrestored",()=>{
    lost=false; renderer.domElement.hidden=false; refresh();
  });
} catch {
  // The title glyph stays visible on systems without WebGL.
}
