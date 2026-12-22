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
  const kindsRef = useRef<string[]>(['bean']);
  const swapIndexRef = useRef(0);
  const wideRef = useRef(4.1);
  const hiddenRef = useRef(Boolean(hidden));

  useEffect(() => {
    hiddenRef.current = Boolean(hidden);
  }, [hidden]);

  // Update target ingredient list without destroying or resetting falling items mid-air.
  // Each item smoothly swaps to the new dish's ingredients as it loops past the bottom edge.
  useEffect(() => {
    const parsed = fallKinds
      .split(/\s+/)
      .map((k) => k.trim())
      .filter((k) => Boolean(MAKE_INGREDIENT[k]));
    const nextKinds = parsed.length ? parsed : ['bean'];
    const prevKinds = kindsRef.current;
    const same =
      prevKinds.length === nextKinds.length && prevKinds.every((k, i) => k === nextKinds[i]);
    if (!same) {
      kindsRef.current = nextKinds;
      swapIndexRef.current = 0;
    }
  }, [fallKinds]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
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

    const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
    let lastW = 0;
    let lastH = 0;

    const resize = (force = false) => {
      if (!renderer) return;
      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;

      // Ignore minor vertical-only height changes caused by mobile browser URL bars
      // collapsing/expanding while scrolling, which otherwise wipe & reload the canvas.
      if (!force && lastW === w && isTouchDevice && Math.abs(h - lastH) < 180) {
        return;
      }
      if (!force && lastW === w && lastH === h) {
        return;
      }

      lastW = w;
      lastH = h;
      wideRef.current = 4.1 * Math.min(w / Math.max(h, 1), 1.8);
      renderer.setPixelRatio(getDpr());
      renderer.setSize(w, h, false);
      cam.aspect = w / Math.max(h, 1);
      cam.updateProjectionMatrix();
      if (!hiddenRef.current) {
        renderer.render(sc, cam);
      }
    };

    const onResize = () => resize(false);
    let orientTimer: number | null = null;
    const onOrientationChange = () => {
      if (orientTimer !== null) window.clearTimeout(orientTimer);
      orientTimer = window.setTimeout(() => resize(true), 160);
    };

    resize(true);
    window.addEventListener('resize', onResize, {passive: true});
    window.addEventListener('orientationchange', onOrientationChange, {passive: true});

    const populateGroup = (group: THREE.Group, kind: string) => {
      while (group.children.length > 0) {
        const child = group.children[0];
        group.remove(child);
        if (child instanceof THREE.Group) {
          disposeGroup(child);
        } else if (child instanceof THREE.Mesh) {
          child.geometry?.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material?.dispose();
          }
        }
      }
      MAKE_INGREDIENT[kind](group);
      group.userData.kind = kind;
    };

    const initialKinds = kindsRef.current;
    const edgeY = 6.2;

    itemsRef.current = Array.from({length: 18}, (_, k) => {
      const o = new THREE.Group();
      const kind = initialKinds[k % initialKinds.length];
      MAKE_INGREDIENT[kind](o);
      o.scale.setScalar(0.25 + (k % 3) * 0.11);
      o.position.set(
        (((k * 0.618) % 1) * 2 - 1) * wideRef.current,
        edgeY - k * ((edgeY * 2) / 18),
        -(2 - (k % 3)),
      );
      o.rotation.set(AIR_PHYSICS[kind] ? 0 : k, k * 2, 0);
      const [v, spin, sway] = AIR_PHYSICS[kind] || [0.95, 0.5, 0.08];
      const near = 1.2 - (k % 3) * 0.2;
      const speed = v * near;
      const rz = Math.sin(k) * 0.4;
      o.rotation.z = rz;
      o.userData = {
        kind,
        layer: k % 3,
        v: speed,
        now: speed,
        s: spin * (k % 2 ? 1 : -1),
        sway,
        x: o.position.x,
        t: k,
        z: rz,
      };
      sc.add(o);
      return o;
    });

    const calm = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
    let rafId = 0;
    let prev = 0;

    const onVisibilityChange = () => {
      if (!document.hidden) {
        prev = 0;
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const fall = (now = 0) => {
      rafId = requestAnimationFrame(fall);
      if (hiddenRef.current) {
        prev = now;
        return;
      }
      if (prev === 0) {
        prev = now;
      }
      const dt = Math.max(0, Math.min((now - prev) / 1000, 0.05));
      prev = now;

      if (!calm) {
        const wide = wideRef.current;
        itemsRef.current.forEach((o) => {
          const u = o.userData as {
            kind: string;
            layer: number;
            v: number;
            now: number;
            s: number;
            sway: number;
            x: number;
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

          if (o.position.y < -edgeY) {
            const activeKinds = kindsRef.current;
            const nextKind = activeKinds[swapIndexRef.current % activeKinds.length];
            swapIndexRef.current += 1;

            if (nextKind !== u.kind) {
              populateGroup(o, nextKind);
              const [v, spin, sway] = AIR_PHYSICS[nextKind] || [0.95, 0.5, 0.08];
              const near = 1.2 - u.layer * 0.2;
              u.v = v * near;
              u.s = spin * (swapIndexRef.current % 2 ? 1 : -1);
              u.sway = sway;
            }

            o.position.y = edgeY + Math.random() * 0.4;
            u.x = (Math.random() * 2 - 1) * wide;
            u.now = u.v * 0.55;
          }
        });
      }
      renderer?.render(sc, cam);
    };
    rafId = requestAnimationFrame(fall);

    return () => {
      cancelAnimationFrame(rafId);
      if (orientTimer !== null) window.clearTimeout(orientTimer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onOrientationChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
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

  return <div id="rain" ref={hostRef} hidden={hidden} />;
}
