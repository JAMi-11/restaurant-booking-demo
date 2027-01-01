"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { TABLES, type TableDef } from "@/lib/booking";
import { TONE, type TableTone } from "./FloorPlan";
import { useViewer } from "./useViewer";

export type RoomProps = { tones: Record<string, TableTone>; selected?: string | null; onSelect?: (id: string) => void };

const WOOD = "#4a2a1c", CANE = "#b98a54", BRASS = "#c9973f", CLOTH = "#f1ece2";

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const floorTexture = () => {
  const t = canvasTexture(256, 256, (g) => {
    for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) {
      g.fillStyle = `hsl(20 35% ${14 + ((x * 7 + y * 13 + 40) % 7)}%)`;
      g.fillRect(x * 96 + (y % 2) * 48, y * 32, 94, 30);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 3);
  return t;
};

// The river outside the windows, with lights from the far bank.
const RIVER = {
  vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform float t; varying vec2 v;
  void main(){
    vec3 sky = mix(vec3(.20,.30,.62), vec3(.05,.08,.24), smoothstep(.55, 1., v.y));
    vec3 water = mix(vec3(.03,.06,.18), vec3(.13,.22,.48), v.y / .55);
    float ripple = sin(v.y * 190. - t * 2. + sin(v.x * 26. + t) * 2.);
    water += vec3(.10,.14,.26) * pow(max(0., ripple), 6.);
    float lamp = pow(max(0., sin(v.x * 71.) * sin(v.x * 23. + 1.)), 8.);
    water += vec3(1.,.66,.25) * lamp * smoothstep(.2, .55, v.y) * (.5 + .5 * sin(v.y * 260. - t * 3.));
    vec3 c = v.y < .55 ? water : sky;
    c += vec3(1.,.72,.35) * lamp * step(.55, v.y) * step(v.y, .575) * 2.;
    if (v.y > .55 && v.y < .55 + .045 + .025 * sin(v.x * 43.) * sin(v.x * 11.)) c = mix(c, vec3(.015,.03,.07), .85);
    gl_FragColor = vec4(c, 1.);
  }`,
};

function River() {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ t: { value: 0 } }), []);
  useFrame((s) => { if (mat.current) mat.current.uniforms.t.value = s.clock.elapsedTime; });
  return (
    <mesh position={[0, 1.5, -4.62]}>
      <planeGeometry args={[12.4, 3]} />
      <shaderMaterial ref={mat} uniforms={uniforms} {...RIVER} />
    </mesh>
  );
}

function Shell({ floor }: { floor: THREE.Texture }) {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[12.4, 9.2]} /><meshStandardMaterial map={floor} roughness={0.55} /></mesh>
      <River />
      {[-6.1, -3.05, 0, 3.05, 6.1].map((x) => <mesh key={x} position={[x, 1.5, -4.55]}><boxGeometry args={[0.22, 3, 0.16]} /><meshStandardMaterial color="#20264f" /></mesh>)}
      {[0.12, 2.3, 3].map((y) => <mesh key={y} position={[0, y, -4.55]}><boxGeometry args={[12.4, y === 0.12 ? 0.24 : 0.09, 0.14]} /><meshStandardMaterial color="#20264f" /></mesh>)}
      {[-6.2, 6.2].map((x) => <mesh key={x} position={[x, 0.55, 0]}><boxGeometry args={[0.12, 1.1, 9.2]} /><meshStandardMaterial color="#232a57" /></mesh>)}
      {/* booth benches */}
      {[-4, -1, 2.9].map((x, i) => (
        <group key={x} position={[x, 0, 3.75]}>
          <mesh position={[0, 0.25, 0]}><boxGeometry args={[[1.7, 2.3, 2.9][i], 0.5, 0.45]} /><meshStandardMaterial color="#2c3d78" /></mesh>
          <mesh position={[0, 0.65, 0.2]}><boxGeometry args={[[1.7, 2.3, 2.9][i], 0.75, 0.14]} /><meshStandardMaterial color="#34478a" /></mesh>
        </group>
      ))}
    </group>
  );
}

function Chair({ x, z, turn }: { x: number; z: number; turn: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={turn}>
      <mesh position={[0, 0.45, 0]}><boxGeometry args={[0.42, 0.07, 0.4]} /><meshStandardMaterial color={CANE} roughness={0.8} /></mesh>
      <mesh position={[0, 0.76, 0.19]}><boxGeometry args={[0.42, 0.34, 0.04]} /><meshStandardMaterial color={CANE} roughness={0.8} /></mesh>
      {[-0.19, 0.19].flatMap((lx) => [-0.17, 0.18].map((lz) => <mesh key={`${lx}${lz}`} position={[lx, lz > 0 ? 0.48 : 0.22, lz]}><boxGeometry args={[0.04, lz > 0 ? 0.96 : 0.44, 0.04]} /><meshStandardMaterial color={WOOD} /></mesh>))}
    </group>
  );
}

function Table({ t, tone, selected, onSelect, label, glow }: { t: TableDef; tone: TableTone; selected: boolean; onSelect?: (id: string) => void; label: THREE.Texture; glow: THREE.Texture }) {
  const top = useRef<THREE.Group>(null);
  const ring = useRef<THREE.MeshBasicMaterial>(null);
  const width = t.seats > 6 ? 2.3 : t.seats > 4 ? 1.8 : t.seats > 2 ? 1.05 : 0.75;
  const deep = t.seats > 2 ? 0.95 : 0.75;
  const perSide = Math.ceil(t.seats / 2);
  const booth = t.area === "Booth";
  const can = !!onSelect && tone !== "blocked";
  const tall = useThree((s) => s.size.width / s.size.height < 1.05);
  useFrame((s, dt) => {
    if (top.current) top.current.position.y = THREE.MathUtils.damp(top.current.position.y, selected ? 0.22 : 0, 8, dt);
    if (ring.current) ring.current.opacity = selected ? 0.85 + Math.sin(s.clock.elapsedTime * 4) * 0.15 : tone === "blocked" ? 0.18 : 0.6;
  });
  return (
    <group position={[t.x, 0, t.z]}
      onClick={(e) => { if (e.delta > 6 || !can) return; e.stopPropagation(); onSelect!(t.id); }}
      onPointerOver={(e) => { if (can) { e.stopPropagation(); document.body.style.cursor = "pointer"; } }}
      onPointerOut={() => { document.body.style.cursor = ""; }}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.012} scale={[width + 1.1, deep + 1.3, 1]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial ref={ring} map={glow} color={TONE[selected ? "picked" : tone].colour} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      {Array.from({ length: t.seats }, (_, i) => {
        const col = i % perSide;
        const x = (col - (perSide - 1) / 2) * (width / perSide);
        const front = i < perSide; // the far side of the table
        if (booth && !front) return null; // the bench seats this side
        return <Chair key={i} x={x} z={front ? -deep / 2 - 0.22 : deep / 2 + 0.22} turn={front ? Math.PI : 0} />;
      })}
      <group ref={top}>
        <mesh position-y={0.72}><boxGeometry args={[width, 0.07, deep]} /><meshStandardMaterial color={WOOD} roughness={0.3} metalness={0.15} emissive={TONE[tone].colour} emissiveIntensity={tone === "booked" || tone === "seated" ? 0.55 : 0} /></mesh>
        <mesh position-y={0.36}><cylinderGeometry args={[0.06, 0.22, 0.7, 12]} /><meshStandardMaterial color="#1b1b22" /></mesh>
        {Array.from({ length: t.seats }, (_, i) => <mesh key={i} position={[((i % perSide) - (perSide - 1) / 2) * (width / perSide), 0.766, i < perSide ? -deep / 4 : deep / 4]}><cylinderGeometry args={[0.11, 0.11, 0.012, 20]} /><meshStandardMaterial color={CLOTH} /></mesh>)}
        <mesh position-y={0.82}><cylinderGeometry args={[0.035, 0.045, 0.1, 10]} /><meshStandardMaterial color="#ffcf7a" emissive="#ffab33" emissiveIntensity={2.2} /></mesh>
        <sprite position-y={1.28} scale={tall ? [1.3, 0.65, 1] : [0.66, 0.33, 1]}><spriteMaterial map={label} depthTest={false} transparent /></sprite>
      </group>
    </group>
  );
}

function Lamp({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 2.95, z]} scale={0.75}>
      <mesh><sphereGeometry args={[0.28, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={BRASS} metalness={0.7} roughness={0.3} side={THREE.DoubleSide} /></mesh>
      <mesh position-y={0.03}><sphereGeometry args={[0.09, 10, 8]} /><meshBasicMaterial color="#ffd48a" /></mesh>
      <mesh position-y={0.62}><cylinderGeometry args={[0.012, 0.012, 0.7, 6]} /><meshStandardMaterial color="#111" /></mesh>
    </group>
  );
}

function Rig({ turn, focus, still }: { turn: React.RefObject<{ turn: number }>; focus?: TableDef; still: boolean }) {
  const { camera, size } = useThree();
  const look = useRef(new THREE.Vector3(0, 0.3, 0));
  const started = useRef(false);
  const want = useMemo(() => new THREE.Vector3(), []);
  const aim = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    // Far enough for the whole floor to fit, whatever the shape of the box.
    // In a tall box the room is viewed from its end, so its long side runs up the screen.
    const aspect = size.width / size.height, tall = aspect < 1.05;
    const reach = tall ? Math.max(14, 14.5 / aspect) : Math.max(10.8, 18.5 / aspect);
    const near = focus ? 0.66 : 1;
    const angle = (turn.current.turn + 0.55) * 0.6 + (tall ? Math.PI / 2 : 0);
    aim.set(focus ? focus.x * 0.6 : 0, 0.4, focus ? focus.z * 0.6 : 0);
    want.set(Math.sin(angle) * reach * 0.72 * near, reach * 0.68 * near, Math.cos(angle) * reach * 0.72 * near).add(aim);
    if (!started.current) { started.current = true; if (still) camera.position.copy(want); else camera.position.set(0, reach * 1.5, 0.1); }
    const k = still ? 1 : 1 - Math.exp(-dt * 2.6);
    camera.position.lerp(want, k);
    look.current.lerp(aim, k);
    camera.lookAt(look.current);
  });
  return null;
}

export default function Room3D({ tones, selected, onSelect }: RoomProps) {
  const { wrap, view, visible, phone, still, drag } = useViewer();
  const tex = useMemo(() => ({
    floor: floorTexture(),
    glow: canvasTexture(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 10, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,.95)"); r.addColorStop(0.55, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }),
    labels: Object.fromEntries(TABLES.map((t) => [t.id, canvasTexture(192, 96, (g) => {
      g.fillStyle = "rgba(12,15,40,.88)"; g.beginPath(); g.roundRect(8, 10, 176, 76, 38); g.fill();
      g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "600 40px system-ui"; g.fillText(`${t.id}  ·  ${t.seats}`, 96, 50);
    })])),
  }), []);
  useEffect(() => () => { tex.floor.dispose(); tex.glow.dispose(); Object.values(tex.labels).forEach((t) => t.dispose()); document.body.style.cursor = ""; }, [tex]);
  const focus = TABLES.find((t) => t.id === selected);
  return (
    <div ref={wrap} className="room3d" {...drag} aria-label="3D view of the dining room. Drag or use arrow keys to look around. The floor plan offers the same tables as buttons.">
      <Canvas frameloop={visible ? "always" : "never"} dpr={[1, phone ? 1.5 : 2]} camera={{ fov: 38 }} gl={{ antialias: true, powerPreference: "high-performance" }}>
        <color attach="background" args={["#11153a"]} />
        <ambientLight intensity={0.75} color="#aab6ee" />
        <directionalLight position={[3, 8, 5]} intensity={1.1} color="#ffe2b0" />
        <pointLight position={[-3, 2.2, 0]} intensity={7} color="#ffb057" />
        <pointLight position={[3, 2.2, 0.5]} intensity={7} color="#ffb057" />
        <Shell floor={tex.floor} />
        {TABLES.map((t) => <Table key={t.id} t={t} tone={tones[t.id] ?? "free"} selected={t.id === selected} onSelect={onSelect} label={tex.labels[t.id]} glow={tex.glow} />)}
        {[[-4.4, -1.4], [-1.6, 1.5], [1.4, -1.4], [4.6, 1.5]].map(([x, z]) => <Lamp key={x} x={x} z={z} />)}
        <Rig turn={view} focus={focus} still={still} />
      </Canvas>
    </div>
  );
}
