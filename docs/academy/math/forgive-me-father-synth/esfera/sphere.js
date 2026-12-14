import { BufferAttribute, BufferGeometry, CanvasTexture, Color, LineBasicMaterial, LineLoop, PerspectiveCamera, Points, Scene, ShaderMaterial, Vector3, WebGLRenderer } from "../../intro-quant-pytorch/vendor/three.module.min.js";

export function makeSphere(original, atlas, cell, columns, symbols, shell, sparks) {
  const renderer=new WebGLRenderer({antialias:false,powerPreference:"low-power"});
  const world=new Scene();
  world.background=new Color("#050203");
  const camera=new PerspectiveCamera(44,1,.1,25);
  const orbits=[];
  for(let i=0;i<2;i++){
    const ring=new LineLoop(new BufferGeometry().setFromPoints(Array.from({length:96},(_,n)=>{
      const a=n*2*Math.PI/96;
      return new Vector3(Math.cos(a),Math.sin(a),0);
    })),new LineBasicMaterial({color:i===0?0xff2400:0xe9ddd2,transparent:true,opacity:.3}));
    ring.rotation.z=-.19;
    world.add(ring);
    orbits.push(ring);
  }
  const coords=new Float32Array((shell.length+sparks.length)*3);
  const attrs=new Float32Array(coords.length);
  shell.forEach((p,i)=>{
    coords.set([p.theta,p.phi,p.phase],i*3);
    attrs.set([p.glyph,0,p.kick],i*3);
  });
  sparks.forEach((p,index)=>{
    const i=shell.length+index;
    coords.set([p.a,p.r,p.s],i*3);
    attrs.set([p.g,1,p.c],i*3);
  });
  const geometry=new BufferGeometry();
  geometry.setAttribute("position",new BufferAttribute(coords,3));
  geometry.setAttribute("detail",new BufferAttribute(attrs,3));
  const texture=new CanvasTexture(atlas);
  texture.flipY=false;
  const material=new ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{
      atlas:{value:texture},cols:{value:columns},rows:{value:atlas.height/cell},symbols:{value:symbols},
      elapsed:{value:0},kick:{value:0},clap:{value:0},acid:{value:0},stab:{value:0},energy:{value:0},pointScale:{value:1}
    },
    vertexShader:`
      attribute vec3 detail;
      uniform float elapsed,kick,clap,acid,stab,energy,pointScale,symbols;
      varying float entry,opacity;
      void main() {
        float angle=position.x-elapsed*.12-acid*.4;
        float pulse=kick*.16;
        vec3 point;
        float col=0.;
        float size=14.;
        if(detail.y<.5) {
          float phi=position.y;
          float warp=1.+pulse+.05*sin(phi*5.+angle*3.+elapsed*.7)+.12*kick*detail.z;
          float lat=sin(phi);
          float depth=(1.+sin(angle)*lat)*.5;
          point=vec3(cos(angle)*lat,cos(phi)*.94,sin(angle)*lat)*warp;
          if(abs(cos(phi))<.18&&depth>.55) col=point.x<0.?2.:3.;
          else if(depth<.35) col=1.;
          opacity=(.12+.8*depth)*(.55+.45*energy+.4*kick);
          size=(14.+11.*depth)*(1.+.5*kick);
        } else {
          float flow=fract(position.y+elapsed*.05*position.z+kick*.02);
          float r=1.05+flow*(1.1+stab*.8);
          point=vec3(cos(angle)*r,sin(angle)*r*.62,.2);
          col=detail.z;
          opacity=(1.-flow)*(.08+.5*stab+.25*kick);
          size=9.;
        }
        vec4 mv=modelViewMatrix*vec4(point,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(size*pointScale*4./-mv.z,4.,33.);
        entry=col*symbols+mod(detail.x+floor(elapsed*.3)+step(.5,clap)*7.,symbols);
      }`,
    fragmentShader:`
      uniform sampler2D atlas; uniform float cols, rows;
      varying float entry,opacity;
      void main(){
        vec2 origin=vec2(mod(entry,cols),floor(entry/cols));
        vec4 glyph=texture2D(atlas,(origin+gl_PointCoord)/vec2(cols,rows));
        if(glyph.a<.02)discard;
        gl_FragColor=vec4(glyph.rgb,glyph.a*opacity);
      }`
  });
  const glyphs=new Points(geometry,material);
  glyphs.frustumCulled=false;
  world.add(glyphs);
  const output=renderer.domElement;
  output.setAttribute("aria-hidden","true");
  output.style.pointerEvents="none";
  original.after(output);
  let lost=false,last;
  function render(t,vis){
    last=[t,vis];
    if(lost)return false;
    for(const name of ["kick","clap","acid","stab","energy"]) material.uniforms[name].value=vis[name];
    material.uniforms.elapsed.value=t;
    const pulse=1+vis.kick*.18;
    orbits[0].scale.set(1.25*pulse,.34*pulse,1);
    orbits[1].scale.set((1.35+vis.open*.4)*pulse,(.42+vis.open*.1)*pulse,1);
    orbits[0].material.opacity=.25+vis.kick*.5;
    orbits[1].material.opacity=.18+vis.open*.4;
    renderer.render(world,camera);
    return true;
  }
  function resize(){
    const w=innerWidth,h=innerHeight;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio||1,1.5,Math.sqrt(4e6/(w*h)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(w,h,false);
    material.uniforms.pointScale.value=Math.min(w/740,1.3)*ratio;
    camera.aspect=w/h;
    camera.position.z=w<600?Math.max(3.5,4.2/camera.aspect):4.5;
    camera.updateProjectionMatrix();
    if(last)render(...last);
  }
  addEventListener("resize",resize);
  output.addEventListener("webglcontextlost",event=>{
    event.preventDefault();lost=true;output.style.visibility="hidden";original.style.visibility="visible";
  });
  output.addEventListener("webglcontextrestored",()=>{
    lost=false;output.style.visibility="visible";original.style.visibility="hidden";
    if(last)render(...last);
  });
  resize();
  original.style.visibility="hidden";
  return render;
}
