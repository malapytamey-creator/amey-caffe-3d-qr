import {useEffect, useRef} from 'react';
import * as THREE from 'three';
import {AIR_PHYSICS, MAKE_INGREDIENT, disposeGroup} from '../utils/threeBuilders';

interface IngredientRainProps {
  fallKinds: string;
  hidden?: boolean;
}

export function IngredientRain({fallKinds, hidden}: IngredientRainProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const itemsRef = useRef<THREE.Group[]>([]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
    } catch {
      return;
    }

    const getDpr = () =>
      Math.min(window.devicePixelRatio || 1, window.innerWidth < 640 ? 1.25 : 1.5);
    renderer.setPixelRatio(getDpr());
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const sc = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 50);
    cam.position.z = 10;
    sc.add(new THREE.HemisphereLight(0xffffff, 0x776655, 2.3));
    const dir = new THREE.DirectionalLight(0xffffff, 1.8);
    dir.position.set(3, 4, 6);
    sc.add(dir);

    sceneRef.current = sc;

    const resize = () => {
      if (!renderer) return;
      renderer.setPixelRatio(getDpr());
      renderer.setSize(window.innerWidth, window.innerHeight);
      cam.aspect = window.innerWidth / Math.max(window.innerHeight, 1);
      cam.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    const calm = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
    let rafId = 0;
    let prev = 0;

    const fall = (now = 0) => {
      rafId = requestAnimationFrame(fall);
      const dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;
      if (!calm) {
        itemsRef.current.forEach((o) => {
          const u = o.userData as {
            v: number;
            now: number;
            s: number;
            sway: number;
            x: number;
            wide: number;
            t: number;
            z: number;
          };
          u.now += (u.v - u.now) * Math.min(dt * 1.5, 1);
          u.t += dt;
          o.position.y -= u.now * dt;
          o.position.x = u.x + Math.sin(u.t * 1.3) * u.sway;
          o.rotation.x += u.s * dt * 0.6;
          o.rotation.y += (u.s || 0.25) * dt;
          o.rotation.z = u.z + Math.sin(u.t * 1.7) * u.sway * 0.7;
          if (o.position.y < -5.5) {
            o.position.y = 5.5;
            u.x = (Math.random() * 2 - 1) * u.wide;
            u.now = u.v * 0.4;
          }
        });
      }
      renderer?.render(sc, cam);
    };
    rafId = requestAnimationFrame(fall);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      renderer?.domElement.removeEventListener('webglcontextlost', onContextLost);
      itemsRef.current.forEach((o) => {
        sc.remove(o);
        disposeGroup(o);
      });
      itemsRef.current = [];
      sceneRef.current = null;
      renderer?.dispose();
      if (renderer?.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    const sc = sceneRef.current;
    if (!sc) return;

    itemsRef.current.forEach((o) => {
      sc.remove(o);
      disposeGroup(o);
    });

    const parsed = fallKinds
      .split(/\s+/)
      .map((k) => k.trim())
      .filter((k) => Boolean(MAKE_INGREDIENT[k]));
    const kinds = parsed.length ? parsed : ['bean'];
    const wide = 4.1 * Math.min(window.innerWidth / Math.max(window.innerHeight, 1), 1.8);

    itemsRef.current = Array.from({length: 18}, (_, k) => {
      const o = new THREE.Group();
      const kind = kinds[k % kinds.length];
      MAKE_INGREDIENT[kind](o);
      o.scale.setScalar(0.25 + (k % 3) * 0.11);
      o.position.set((((k * 0.618) % 1) * 2 - 1) * wide, 5.5 - k * 0.61, -(2 - (k % 3)));
      o.rotation.set(AIR_PHYSICS[kind] ? 0 : k, k * 2, 0);
      const [v, spin, sway] = AIR_PHYSICS[kind] || [0.95, 0.5, 0.08];
      const near = 1.2 - (k % 3) * 0.2;
      const speed = v * near;
      const rz = Math.sin(k) * 0.4;
      o.rotation.z = rz;
      o.userData = {
        v: speed,
        now: speed,
        s: spin * (k % 2 ? 1 : -1),
        sway,
        x: o.position.x,
        wide,
        t: k,
        z: rz,
      };
      sc.add(o);
      return o;
    });
  }, [fallKinds]);

  return <div id="rain" ref={hostRef} hidden={hidden} />;
}
