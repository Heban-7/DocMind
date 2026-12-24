import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Euler,
  Fog,
  GridHelper,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  Quaternion,
  Scene as World,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
  type Material,
  type Object3D,
} from "three";

import { clamp, ease, isSmall, lerp, span } from "./motion";
import { drawPage } from "./sample-report";

export interface Scene {
  /** Moves time on by dt seconds and draws the scene at p, 0 to 1 along the camera's path. */
  frame: (dt: number, p: number) => void;
  /** Throws one page in by hand; a moment later its figure comes out. */
  feed: () => void;
  stop: () => void;
}

const TURN = Math.PI * 2;
const PAGES_IN_FLIGHT = 108;
const FLYING_FIGURES = 130;
const DUST = 1300;

/** What each page is marked with once it is through. */
const HITS = [
  ["rev.25", "profit.25", "assets.25"],
  ["rev.25", "gross.25", "op.25", "profit.25", "profit.24"],
  ["cash.25", "assets.25", "eq.25"],
  ["print.25", "print.24", "rev.25"],
];

/** What comes out when page 1, 2, 3 or 4 is fed by hand. */
const READOUTS = [
  ["412,650", "Revenue 2025, page 1"],
  ["42,430", "Profit for the year, page 2"],
  ["36,845", "Cash held, page 3"],
  ["98,350", "Printing services, page 4"],
];

/**
 * The camera's path: when, where it stands, what it looks at. It starts above
 * the machine, so the machine rises into view.
 */
const PATH = [
  { at: 0, camera: [0, 11, 34], look: [0, 15.5, 0] },
  { at: 0.27, camera: [0, 5.2, 26], look: [0, 5.1, 0] },
  { at: 0.56, camera: [-14, 1.4, 14], look: [-9.5, 0.6, 0] },
  { at: 0.77, camera: [-7.2, 0.7, 9.4], look: [0.6, 0.2, 0] },
  { at: 0.95, camera: [11, 1.6, 16], look: [7.6, -0.4, 0] },
  { at: 1.01, camera: [11.8, 1.5, 16], look: [8.6, -0.5, 0] },
];

const CURTAIN_VERTEX = `varying vec2 u;
void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

// the curtain of light inside the ring; f flashes when a fed page goes through
const CURTAIN_FRAGMENT = `varying vec2 u;uniform float t,f;
void main(){
  float r=length(u);float a=atan(u.y,u.x);
  float w=sin(r*26.-t*2.4+sin(a*5.+t)*.8)*.5+.5;
  float s=1.-smoothstep(0.,.05,abs(u.y-sin(t*.7)*.95));
  float o=(pow(r,3.)*.5+w*.1*r+s*.6+f*(1.-r)*1.5)*(1.-smoothstep(.97,1.,r));
  gl_FragColor=vec4(mix(vec3(.86,.56,.16),vec3(1.,.9,.64),s+f*.7),o);
}`;

// blue going in on a wide spiral, gold coming out in a narrower stream
const DUST_VERTEX = `attribute vec3 r;uniform float t,s;varying vec4 c;
void main(){
  float u=fract(r.x+t*(.014+r.z*.014));float x=(u-.5)*46.;float k=min(1.,abs(x)/22.);
  float rad=x<0.?(.6+k*9.)*(.3+r.y):(1.+k*4.5)*(.2+r.y);
  float a=r.z*6.28+u*(x<0.?16.:3.);
  vec4 m=modelViewMatrix*vec4(x,cos(a)*rad,sin(a)*rad,1.);
  gl_Position=projectionMatrix*m;gl_PointSize=s*(1.+r.y*2.4)*20./-m.z;
  c=vec4(x<0.?vec3(.5,.68,1.):vec3(1.,.8,.42),.75*smoothstep(0.,.08,u)*(1.-smoothstep(.9,1.,u)));
}`;

const DUST_FRAGMENT = `varying vec4 c;
void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c.rgb,c.a*(1.-smoothstep(.1,.5,d)));}`;

/** Page n as a texture: bluish as it arrives, warm and marked once it is through. */
function pageTexture(n: number, through: boolean): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 724;
  const g = c.getContext("2d")!;
  g.scale(512 / 595, 512 / 595);
  drawPage(g, n, { ink: "#122453", paper: through ? "#fffaf0" : "#f2f6ff", highlight: "#ffc94f", hit: through ? HITS[n - 1] : [] });
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function haloTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,214,120,.62)");
  r.addColorStop(0.2, "rgba(120,130,190,.3)");
  r.addColorStop(0.5, "rgba(50,90,210,.2)");
  r.addColorStop(1, "rgba(20,50,160,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

/** Builds the scene on `canvas`; null when the browser has no WebGL. */
export function buildScene(canvas: HTMLCanvasElement, readout: HTMLElement, still: boolean): Scene | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  let ratio = Math.min(window.devicePixelRatio, 1.6);
  renderer.setPixelRatio(ratio);

  const world = new World();
  world.fog = new Fog(0x0a1d58, 28, 66);
  const camera = new PerspectiveCamera(40, 1, 0.1, 120);
  const add = <T extends Object3D>(o: T, x = 0, y = 0, z = 0): T => {
    o.position.set(x, y, z);
    world.add(o);
    return o;
  };

  // lights: blue on the side pages come from, gold in the ring, warm where they leave
  add(new AmbientLight(0xffffff, 0.78));
  add(new DirectionalLight(0xffffff, 0.95), 4, 9, 12);
  add(new PointLight(0x8fb0ff, 0.9, 30, 0), -13, 2, 5);
  const ringLight = add(new PointLight(0xffd98a, 0.8, 20, 0), 1.5, 0, 3.5);
  add(new PointLight(0xfff0cc, 0.5, 44, 0), 17, 5, 12);

  // the pages, one mesh per page number: loose ones and finished ones
  const sheet = new PlaneGeometry(1.85, 2.62);
  const white = new Color(1, 1, 1);
  const pages = (through: boolean) =>
    [1, 2, 3, 4].map((n) => {
      const m = new InstancedMesh(sheet, new MeshLambertMaterial({ map: pageTexture(n, through), side: DoubleSide }), PAGES_IN_FLIGHT / 4);
      m.frustumCulled = false;
      for (let k = 0; k < PAGES_IN_FLIGHT / 4; k++) m.setColorAt(k, white);
      return add(m);
    });
  const loose = pages(false);
  const finished = pages(true);
  const wild = Array.from({ length: PAGES_IN_FLIGHT }, () => ({
    angle: Math.random() * TURN,
    radius: 0.25 + Math.random() * 0.95,
    x: (Math.random() - 0.5) * 9,
    y: (Math.random() - 0.5) * 9,
    z: (Math.random() - 0.5) * 5,
  }));

  const M = new Matrix4();
  const Q = new Quaternion();
  const V = new Vector3();
  const S = new Vector3();
  const E = new Euler();

  // the machine: rings, blades and a curtain of light
  const machine = add(new Group());
  machine.rotation.y = 0.98;
  const steel = new MeshPhongMaterial({ color: 0x1a45b8, specular: 0xffdf9a, shininess: 60 });
  const glow = new MeshBasicMaterial({ color: 0xffcf6e, fog: false });
  const ring = (radius: number, thickness: number, material: Material, arc = TURN) => {
    const m = new Mesh(new TorusGeometry(radius, thickness, 20, 140, arc), material);
    machine.add(m);
    return m;
  };
  ring(3.75, 0.34, steel);
  ring(3.34, 0.045, glow);
  ring(4.2, 0.03, glow);
  const plates = [0, 1, 2].map((i) => ({ mesh: ring(4.62, 0.1, steel, 1.5), start: (i / 3) * TURN }));
  const sparks = [0, 1, 2, 3].map((i) => ({ mesh: ring(4.98, 0.035, glow, 0.5), start: (i / 4) * TURN }));
  const blades = new InstancedMesh(new BoxGeometry(0.16, 0.62, 0.5), steel, 48);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TURN;
    blades.setMatrixAt(i, M.compose(V.set(Math.cos(a) * 4.05, Math.sin(a) * 4.05, 0), Q.setFromEuler(E.set(0.5, 0, a - TURN / 4)), S.setScalar(1)));
  }
  machine.add(blades);
  const curtain = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { t: { value: 0 }, f: { value: 0 } },
    vertexShader: CURTAIN_VERTEX,
    fragmentShader: CURTAIN_FRAGMENT,
  });
  machine.add(new Mesh(new CircleGeometry(3.32, 80), curtain));
  const halo = add(
    new Sprite(new SpriteMaterial({ map: haloTexture(), blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false })),
    0,
    0,
    -2,
  );

  // figures lifting off the finished pages
  const cells = add(
    new InstancedMesh(new BoxGeometry(0.62, 0.17, 0.05), new MeshBasicMaterial({ color: 0xffcb5c, transparent: true, opacity: 0.9 }), FLYING_FIGURES),
  );
  cells.frustumCulled = false;
  const flying = Array.from({ length: FLYING_FIGURES }, () => ({
    start: Math.random(),
    lane: Math.floor(Math.random() * 3),
    offset: Math.random() - 0.5,
    rise: Math.random(),
    size: Math.random(),
  }));

  // dust in the stream
  const specks = new BufferGeometry();
  specks.setAttribute("position", new BufferAttribute(new Float32Array(DUST * 3), 3));
  specks.setAttribute("r", new BufferAttribute(new Float32Array(DUST * 3).map(() => Math.random()), 3));
  const dust = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { t: { value: 0 }, s: { value: 1 } },
    vertexShader: DUST_VERTEX,
    fragmentShader: DUST_FRAGMENT,
  });
  add(new Points(specks, dust)).frustumCulled = false;

  const floor = add(new GridHelper(120, 60, 0x5f8bff, 0x2a55c4), 0, -6.4);
  floor.material.transparent = true;
  floor.material.opacity = 0.42;

  // one page thrown in by hand
  const handMaterial = new MeshLambertMaterial({ map: loose[0].material.map, side: DoubleSide, emissive: 0x33415f });
  const hand = add(new Mesh(sheet, handMaterial));
  hand.visible = false;
  let fed = 0;
  let thrownAt = -9;
  let outAt = -9;
  let flash = 0;

  const curve = (of: "camera" | "look") => new CatmullRomCurve3(PATH.map((k) => new Vector3(...(k[of] as [number, number, number]))), false, "centripetal");
  const cameraPath = curve("camera");
  const lookPath = curve("look");
  const along = (p: number) => {
    let i = 0;
    while (i < PATH.length - 2 && p > PATH[i + 1].at) i++;
    const u = clamp((p - PATH[i].at) / (PATH[i + 1].at - PATH[i].at));
    return (i + lerp(u, u * u * (3 - 2 * u), 0.72)) / (PATH.length - 1);
  };

  const stand = new Vector3();
  const look = new Vector3();
  const tint = new Color();
  const IVORY = new Color(1.02, 0.97, 0.84);
  const BLUE = new Color(0.2, 0.4, 1.06);
  const SKY = new Color(0.36, 0.58, 1.12);
  const GOLD = new Color(1.08, 0.88, 0.46);

  let clock = 5;
  let at = 0;
  let pointer = [0, 0];
  let lean = [0, 0];
  let pace = 0.016;
  let timed = 0;

  /** A slower computer gets fewer pixels, not fewer frames. */
  const keepUp = (dt: number) => {
    if (dt < 0.001 || ratio <= 0.8) return;
    pace = pace * 0.95 + dt * 0.05;
    if (++timed < 50 || pace < 0.024) return;
    ratio *= 0.8;
    timed = 0;
    pace = 0.016;
    renderer.setPixelRatio(ratio);
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  };

  const movePages = () => {
    const used = [0, 0, 0, 0];
    for (let i = 0; i < PAGES_IN_FLIGHT; i++) {
      const w = wild[i];
      const k = i % 4;
      const u = (Math.floor(i / 3) / (PAGES_IN_FLIGHT / 3) + clock * 0.0062) % 1;
      const through = u > 0.5;
      let size: number;
      if (!through) {
        // spiralling in: far, wide and tumbling at first, calm at the ring
        const far = 1 - 2 * u;
        const radius = w.radius * Math.pow(far, 0.75) * 8.4;
        const a = w.angle + u * 9 + clock * 0.045;
        V.set(-21 * Math.pow(far, 1.08) - Math.sin(w.angle * 3) * 2.4 * far, Math.cos(a) * radius * 0.82, Math.sin(a) * radius * 0.9);
        E.set(w.x * far + Math.sin(clock * 0.35 + w.angle) * far * 0.5, w.y * far + (1 - far) * -0.35, w.z * far);
        size = lerp(0.82, 1, span(far, 0, 0.2)) * span(u, 0, 0.03);
        tint.copy(white).lerp(i % 3 ? BLUE : SKY, span(far, 0.02, 0.3) * 0.94);
      } else {
        // out in three straight rows
        const far = (u - 0.5) * 2;
        const settled = ease(span(far, 0, 0.2));
        V.set(far * 41, lerp(0, ((i % 3) - 1) * 2.92, settled), lerp(0, -0.4, settled));
        E.set(0, lerp(-0.5, -0.42, settled), 0);
        size = lerp(0.82, 1, settled);
        tint.copy(GOLD).lerp(IVORY, span(far, 0.02, 0.2));
      }
      const [shown, hidden] = through ? [finished[k], loose[k]] : [loose[k], finished[k]];
      shown.setMatrixAt(used[k], M.compose(V, Q.setFromEuler(E), S.setScalar(size)));
      shown.setColorAt(used[k], tint);
      hidden.setMatrixAt(used[k], M.makeScale(0, 0, 0));
      used[k]++;
    }
    for (const m of [...loose, ...finished]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };

  const moveFigures = () => {
    flying.forEach((f, i) => {
      const u = (f.start + clock * 0.02) % 1;
      const arc = Math.sin(u * Math.PI);
      V.set(5 + u * 20 + f.offset * 2, (f.lane - 1) * 2.92 + f.offset * 2 + arc * (f.rise - 0.5) * 2, 0.2 + arc * (1.2 + f.size * 3));
      cells.setMatrixAt(i, M.compose(V, Q.identity(), S.setScalar(arc * (0.5 + f.size * 0.7))));
    });
    cells.instanceMatrix.needsUpdate = true;
  };

  /** Follows the page thrown by hand, then shows the figure that came out of it. */
  const moveHand = (front: number) => {
    const flight = (clock - thrownAt) / 1.7;
    if (flight >= 0 && flight < 1) {
      const e = flight * flight * (3 - 2 * flight);
      hand.position.set(lerp(-3, -0.2, e), lerp(-5.5, 0, e) + Math.sin(flight * Math.PI) * 2, lerp(17, 0.3, e));
      hand.rotation.set((1 - e) * 4, (1 - e) * 5 - 0.5, (1 - e) * 1.5);
      hand.scale.setScalar(lerp(1.5, 0.8, e));
    } else if (hand.visible) {
      hand.visible = false;
      flash = 1;
      outAt = clock;
      const [figure, where] = READOUTS[(fed - 1) % 4];
      const b = document.createElement("b");
      b.textContent = figure;
      readout.replaceChildren(b, ` ${where}, matched`);
    }
    const shown = clock - outAt;
    if (shown >= 4.6) return;
    V.set(isSmall() ? 0 : 3.4 + shown * 0.5, isSmall() ? -7.4 : 3.1, 2).project(camera);
    const x = clamp(((V.x + 1) / 2) * canvas.clientWidth, 12, Math.max(12, canvas.clientWidth - readout.offsetWidth - 12));
    readout.style.transform = `translate(${x}px, ${((1 - V.y) / 2) * canvas.clientHeight}px)`;
    readout.style.opacity = String(Math.min(span(shown, 0, 0.4), 1 - span(shown, 3.4, 4.4)) * front);
  };

  const frame = (dt: number, p: number) => {
    at = p;
    clock += dt;
    keepUp(dt);
    const follow = 1 - Math.exp(-dt * 3);
    lean = lean.map((v, i) => v + (pointer[i] - v) * follow);
    /** 1 while the camera faces the machine, 0 elsewhere. */
    const front = 1 - span(Math.abs(p - 0.27), 0.04, 0.2);

    movePages();
    moveFigures();
    plates.forEach((s) => (s.mesh.rotation.z = s.start + clock * 0.16));
    sparks.forEach((s) => (s.mesh.rotation.z = s.start - clock * 0.34));
    blades.rotation.z = -clock * 0.09;
    flash *= Math.exp(-dt * 2.6);
    curtain.uniforms.t.value = clock;
    curtain.uniforms.f.value = flash;
    dust.uniforms.t.value = clock;
    dust.uniforms.s.value = ratio;
    halo.scale.setScalar(17 + Math.sin(clock * 0.9) + flash * 12);
    ringLight.intensity = 0.8 + flash * 2.5 * front;

    const q = along(p);
    cameraPath.getPoint(q, stand);
    lookPath.getPoint(q, look);
    if (isSmall()) {
      stand.z += 5;
      look.y += 1.2 * front - 2.4 * span(p, 0.4, 0.56);
    }
    // the camera leans a little after the pointer, around what it looks at
    const a = lean[0] * 0.1;
    const dx = stand.x - look.x;
    const dz = stand.z - look.z;
    camera.position.set(
      look.x + dx * Math.cos(a) + dz * Math.sin(a),
      stand.y - lean[1] * 1.1 + Math.sin(clock * 0.3) * 0.12,
      look.z - dx * Math.sin(a) + dz * Math.cos(a),
    );
    camera.lookAt(look);

    moveHand(front);
    if (!fed && p > 0.22 && p < 0.4 && !still) feed(); // the first page throws itself in
    renderer.render(world, camera);
  };

  const feed = () => {
    handMaterial.map = loose[fed % 4].material.map;
    fed++;
    thrownAt = clock;
    hand.visible = true;
    readout.style.opacity = "0";
    if (still) {
      // no flight: straight to the figure
      clock += 1.7;
      frame(0, at);
      clock += 0.5;
      frame(0, at);
    }
  };

  const onPointer = (e: PointerEvent) => {
    pointer = [e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5];
  };
  window.addEventListener("pointermove", onPointer, { passive: true });

  const fit = new ResizeObserver(() => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = isSmall() ? 62 : 40;
    camera.updateProjectionMatrix();
    frame(0, at);
  });
  fit.observe(canvas);

  return {
    frame,
    feed,
    stop: () => {
      fit.disconnect();
      window.removeEventListener("pointermove", onPointer);
      renderer.dispose();
    },
  };
}
