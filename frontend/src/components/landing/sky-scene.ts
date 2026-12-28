/** What the first screen's moving parts read on every frame. */
export interface Live {
  /** How far the first screen has scrolled away, in screens. */
  lift: number;
  /** 1 while an answer is being written, else 0. */
  target: number;
  /** Follows `target` slowly. */
  energy: number;
  /** The pointer over the first screen, 0 to 1 each way. */
  pointer: [number, number];
}

const VERTEX = "attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}";

// r: size, m: pointer, t: time, e: energy, s: lift
const FRAGMENT = `precision mediump float;
uniform vec2 r,m;uniform float t,e,s;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float cloud(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+7.1;a*=.5;}return v;}
void main(){
  vec2 u=gl_FragCoord.xy/r;float ratio=r.x/r.y;vec2 p=vec2(u.x*ratio,u.y);vec2 d=p-vec2(m.x*ratio,m.y);
  float pull=exp(-dot(d,d)*5.)*.16;
  float w=cloud(p*vec2(1.1,2.1)+vec2(t*.035,-t*.02)+cloud(p*1.7-t*.03)*1.1);
  float q=u.y+(w-.5)*.62+pull-e*.13*sin(u.x*3.+t*1.4)+.03;
  vec3 top=vec3(.027,.078,.235),royal=vec3(.085,.235,.64),azure=vec3(.46,.63,1.),cream=vec3(1.,.915,.725),gold=vec3(.965,.735,.29);
  vec3 c=mix(gold,cream,smoothstep(-.22,.07+e*.1,q));
  c=mix(c,azure,smoothstep(.03,.2+e*.1,q));
  c=mix(c,royal,smoothstep(.13,.4+e*.12,q));
  c=mix(c,top,smoothstep(.36,.98,q));
  float k=min(1.,.001+s*2.3),from=max(0.,s-.25)*1.15;
  float alpha=smoothstep(from,from+k,u.y+(w-.5)*k*.6-.2*k);
  c+=(hash(gl_FragCoord.xy+t)-.5)*.018;
  gl_FragColor=vec4(c*alpha,alpha);
}`;

/**
 * The sky behind the question box: navy, blue, cream and gold, brighter while
 * DocMind works, dissolving from the bottom as the page scrolls. Returns a stop
 * function, or null when WebGL is missing (the CSS gradient stays).
 */
export function startSky(canvas: HTMLCanvasElement, live: Live, still: boolean): (() => void) | null {
  const gl = canvas.getContext("webgl", { antialias: false });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "a");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = { size: at("r"), pointer: at("m"), time: at("t"), energy: at("e"), lift: at("s") };

  let x = 0.5;
  let y = 0.5;
  let frame = 0;
  let timer = 0;

  const paint = (ms: number) => {
    live.energy += (live.target - live.energy) * 0.04;
    x += (live.pointer[0] - x) * 0.04;
    y += (1 - live.pointer[1] - y) * 0.04;
    gl.uniform2f(uniforms.size, canvas.width, canvas.height);
    gl.uniform2f(uniforms.pointer, x, y);
    gl.uniform1f(uniforms.time, (ms / 1000) * 1.6 + 20);
    gl.uniform1f(uniforms.energy, live.energy);
    gl.uniform1f(uniforms.lift, live.lift);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = (ms: number) => {
    // out of sight: look again now and then
    if (live.lift > 1.15) {
      timer = window.setTimeout(() => (frame = requestAnimationFrame(loop)), 200);
      return;
    }
    paint(ms);
    frame = requestAnimationFrame(loop);
  };

  // half the pixels: the sky is soft anyway
  const fit = new ResizeObserver(() => {
    canvas.width = Math.max(2, canvas.clientWidth >> 1);
    canvas.height = Math.max(2, canvas.clientHeight >> 1);
    gl.viewport(0, 0, canvas.width, canvas.height);
    paint(still ? 0 : performance.now());
  });
  fit.observe(canvas);

  const onScroll = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => paint(0));
  };
  if (still) window.addEventListener("scroll", onScroll, { passive: true });
  else frame = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(frame);
    window.clearTimeout(timer);
    fit.disconnect();
    window.removeEventListener("scroll", onScroll);
  };
}
