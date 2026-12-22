import {useEffect, useRef} from 'react';
import * as THREE from 'three';
import {generateDefaultAnchors} from '../data/defaultMenu';
import type {DishItem} from '../types';
import {buildDishModel, disposeGroup} from '../utils/threeBuilders';

interface DishStageProps {
  dish: DishItem;
  allDishes: DishItem[];
  onThumbnailsReady: (thumbs: Record<string, string>) => void;
  stageRef?: React.RefObject<HTMLDivElement | null>;
}

export function DishStage({dish, allDishes, onThumbnailsReady, stageRef}: DishStageProps) {
  const internalStageRef = useRef<HTMLDivElement>(null);
  const elRef = stageRef ?? internalStageRef;
  const ingRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<HTMLInputElement>(null);

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const camRef = useRef<THREE.PerspectiveCamera | null>(null);
  const groupRef = useRef<THREE.Group | null>(null);
  const spinRef = useRef(true);
  const activeDishRef = useRef<DishItem>(dish);
  const thumbCacheRef = useRef<Record<string, string>>({});

  // Cached DOM measurements to avoid forced layout reflow inside requestAnimationFrame
  const metricsRef = useRef<{
    width: number;
    height: number;
    tags: Array<{el: HTMLSpanElement; halfW: number; lastZ: number}>;
  }>({width: 340, height: 370, tags: []});

  // Smooth damped rotation targets for drag, momentum flick, and 360° slider
  const rotRef = useRef({
    currentY: 0,
    targetY: 0,
    velocityY: 0,
    currentTilt: 0.43,
    targetTilt: 0.43,
    dragging: false,
    sliding: false,
    lastSliderDeg: -1,
    idleAfterDrag: 0,
  });

  activeDishRef.current = dish;

  const measureTags = () => {
    const el = elRef.current;
    const ingEl = ingRef.current;
    if (!el || !ingEl) return;
    const width = el.clientWidth || 340;
    const height = el.clientHeight || 370;
    const tags = Array.from(ingEl.children).map((node) => {
      const span = node as HTMLSpanElement;
      return {el: span, halfW: span.offsetWidth / 2, lastZ: -1};
    });
    metricsRef.current = {width, height, tags};
  };

  // Boot Three.js scene once
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer;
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
      Math.min(window.devicePixelRatio || 1, window.innerWidth < 640 ? 1.35 : 1.75);
    renderer.setPixelRatio(getDpr());
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const width = el.clientWidth || 340;
    const height = el.clientHeight || 370;
    renderer.setSize(width, height, false);
    el.appendChild(renderer.domElement);

    const sc = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(35, width / Math.max(height, 1), 0.1, 50);
    const rot = rotRef.current;
    let appliedTilt = -999;

    const updateCamera = (force = false) => {
      const t = rot.currentTilt;
      if (!force && Math.abs(t - appliedTilt) < 0.0001) return;
      appliedTilt = t;
      cam.position.set(0, Math.sin(t) * 9, Math.cos(t) * 9);
      cam.up.set(0, Math.cos(t), -Math.sin(t));
      cam.lookAt(0, 0, 0);
    };
    updateCamera(true);

    sc.add(new THREE.HemisphereLight(0xffffff, 0x666655, 2.35));
    const dir = new THREE.DirectionalLight(0xffffff, 1.75);
    dir.position.set(3, 5, 4);
    sc.add(dir);

    rendererRef.current = renderer;
    sceneRef.current = sc;
    camRef.current = cam;

    let dragX: number | null = null;
    let dragY = 0;
    let lastMoveTime = 0;

    const onDown = (e: PointerEvent) => {
      dragX = e.clientX;
      dragY = e.clientY;
      lastMoveTime = performance.now();
      rot.dragging = true;
      rot.velocityY = 0;
      rot.idleAfterDrag = 0;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // iOS Safari may throw on synthetic/inactive pointerId
      }
    };

    const onMove = (e: PointerEvent) => {
      if (dragX === null) return;
      const now = performance.now();
      const dx = e.clientX - dragX;
      const dy = e.clientY - dragY;
      const dtMs = Math.max(4, now - lastMoveTime);

      const dYaw = dx * 0.011;
      rot.targetY += dYaw;
      rot.targetTilt = Math.max(-0.18, Math.min(1.28, rot.targetTilt + dy * 0.0085));

      // Smoothed instantaneous velocity (radians per second) for silky release flick
      const instantV = (dYaw / dtMs) * 1000;
      rot.velocityY = rot.velocityY * 0.45 + instantV * 0.55;

      dragX = e.clientX;
      dragY = e.clientY;
      lastMoveTime = now;
    };

    const onUp = () => {
      if (dragX === null) return;
      dragX = null;
      rot.dragging = false;
      // Ignore stale velocity if the finger paused before lifting
      if (performance.now() - lastMoveTime > 90) {
        rot.velocityY = 0;
      } else {
        rot.velocityY = Math.max(-8, Math.min(8, rot.velocityY));
      }
      rot.idleAfterDrag = 1.6;
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };

    let lastW = width;
    let lastH = height;
    const onResize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      renderer.setPixelRatio(getDpr());
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      measureTags();
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove, {passive: true});
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('lostpointercapture', onUp);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    window.addEventListener('resize', onResize, {passive: true});

    measureTags();

    const calm = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
    const vec = new THREE.Vector3();
    let rafId = 0;
    let prevTime = 0;

    const onVisibilityChange = () => {
      if (!document.hidden) prevTime = 0;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const orbit = (yaw: number) => {
      const {width: W, height: H, tags} = metricsRef.current;
      if (!W || !H || tags.length === 0) return;
      const dItem = activeDishRef.current;
      const n = tags.length;
      const anchors =
        dItem.anchors && dItem.anchors.length >= n ? dItem.anchors : generateDefaultAnchors(n);

      for (let i = 0; i < n; i++) {
        const tag = tags[i];
        const [r, deg, h, col] = anchors[i] || [1.35, 0, 0];
        const a = yaw + (col ? (deg * Math.PI) / 180 : (i * 6.2832) / n);
        const R2 = Math.max(r, 1.15);
        vec.set(Math.sin(a) * R2, h, Math.cos(a) * R2).project(cam);
        const tx = ((vec.x + 1) * 0.5) * W - tag.halfW;
        const ty = ((1 - vec.y) * 0.5) * H - 12;
        tag.el.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0)`;
        const op = 0.8 + 0.2 * Math.cos(a);
        tag.el.style.opacity = op.toFixed(2);
        const z = Math.round(50 + Math.cos(a) * 40);
        if (z !== tag.lastZ) {
          tag.lastZ = z;
          tag.el.style.zIndex = String(z);
        }
      }
    };

    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      if (document.hidden) {
        prevTime = now;
        return;
      }
      if (prevTime === 0) prevTime = now;
      const dt = Math.max(0.001, Math.min((now - prevTime) / 1000, 0.05));
      prevTime = now;

      const g = groupRef.current;
      if (g) {
        if (!rot.dragging) {
          if (Math.abs(rot.velocityY) > 0.01) {
            rot.targetY += rot.velocityY * dt;
            rot.velocityY *= Math.pow(0.075, dt);
          } else {
            rot.velocityY = 0;
            if (rot.idleAfterDrag > 0) {
              rot.idleAfterDrag = Math.max(0, rot.idleAfterDrag - dt);
            } else if (!calm && spinRef.current && !rot.sliding) {
              // Gentle frame-rate-independent auto-spin (approx 0.36 rad/s)
              rot.targetY += 0.36 * dt;
            }
          }
        }

        // Smooth exponential damping for silky turntable feel
        const yawEase = 1 - Math.exp(-(rot.dragging ? 26 : 12) * dt);
        const tiltEase = 1 - Math.exp(-(rot.dragging ? 22 : 12) * dt);
        rot.currentY += (rot.targetY - rot.currentY) * yawEase;
        rot.currentTilt += (rot.targetTilt - rot.currentTilt) * tiltEase;

        g.rotation.y = rot.currentY;
        updateCamera();

        if (sliderRef.current && !rot.sliding) {
          const deg = Math.round((((rot.currentY * 180) / Math.PI) % 360 + 360) % 360);
          if (deg !== rot.lastSliderDeg) {
            rot.lastSliderDeg = deg;
            sliderRef.current.value = String(deg);
          }
        }

        orbit(rot.currentY);
      }

      renderer.render(sc, cam);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('lostpointercapture', onUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (groupRef.current) {
        sc.remove(groupRef.current);
        disposeGroup(groupRef.current);
        groupRef.current = null;
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
      rendererRef.current = null;
      sceneRef.current = null;
      camRef.current = null;
    };
  }, [elRef]);

  // Generate thumbnails for any dishes missing or updated
  useEffect(() => {
    const renderer = rendererRef.current;
    const sc = sceneRef.current;
    const cam = camRef.current;
    if (!renderer || !sc || !cam) return;

    const prevGroup = groupRef.current;
    if (prevGroup) sc.remove(prevGroup);

    let changed = false;
    const nextMap: Record<string, string> = {};

    allDishes.forEach((d) => {
      const sig = `${d.id}|${d.name}|${d.shape}|${d.color}`;
      if (thumbCacheRef.current[sig]) {
        nextMap[d.id] = thumbCacheRef.current[sig];
        return;
      }
      const g = buildDishModel(d, false);
      sc.add(g);
      renderer.render(sc, cam);
      const url = renderer.domElement.toDataURL();
      sc.remove(g);
      disposeGroup(g);
      thumbCacheRef.current[sig] = url;
      nextMap[d.id] = url;
      changed = true;
    });

    if (prevGroup) sc.add(prevGroup);
    if (changed || Object.keys(nextMap).length > 0) {
      onThumbnailsReady(nextMap);
    }
  }, [allDishes, onThumbnailsReady]);

  // Swap active 3D dish model & re-measure ingredient labels once
  useEffect(() => {
    const sc = sceneRef.current;
    if (!sc) return;
    if (groupRef.current) {
      sc.remove(groupRef.current);
      disposeGroup(groupRef.current);
    }
    const g = buildDishModel(dish, true);
    const rot = rotRef.current;
    rot.currentY = 0;
    rot.targetY = 0;
    rot.velocityY = 0;
    rot.idleAfterDrag = 0;
    rot.lastSliderDeg = 0;
    g.rotation.y = 0;
    sc.add(g);
    groupRef.current = g;
    spinRef.current = true;
    if (sliderRef.current) {
      sliderRef.current.value = '0';
    }
    const id = requestAnimationFrame(measureTags);
    return () => cancelAnimationFrame(id);
  }, [dish]);

  const ingredientList = dish.ingredients
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <>
      <div id="wrap">
        <div
          id="stage"
          ref={elRef}
          aria-label="3D view of the dish. Drag to rotate."
        />
        <div id="ing" ref={ingRef}>
          {ingredientList.map((label, idx) => (
            <span key={`${dish.id}-${idx}-${label}`}>{label}</span>
          ))}
        </div>
      </div>

      <input
        id="turn"
        ref={sliderRef}
        type="range"
        min={0}
        max={360}
        defaultValue={0}
        aria-label="Rotate dish 360 degrees"
        onPointerDown={() => {
          rotRef.current.sliding = true;
          rotRef.current.velocityY = 0;
          spinRef.current = false;
        }}
        onPointerUp={() => {
          rotRef.current.sliding = false;
          rotRef.current.idleAfterDrag = 2.0;
        }}
        onPointerCancel={() => {
          rotRef.current.sliding = false;
        }}
        onInput={(e) => {
          spinRef.current = false;
          const deg = Number(e.currentTarget.value);
          const rot = rotRef.current;
          // Choose shortest rotational path from current angle so 359° → 0° glides smoothly
          const desired = (deg * Math.PI) / 180;
          const base = rot.targetY;
          const normBase = ((base % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          let delta = desired - normBase;
          if (delta > Math.PI) delta -= Math.PI * 2;
          if (delta < -Math.PI) delta += Math.PI * 2;
          rot.targetY = base + delta;
          rot.velocityY = 0;
          rot.lastSliderDeg = Math.round(deg);
        }}
      />

      <div id="info">
        <h3>
          {dish.name}
          <br />
          <small style={{font: "400 14px 'DM Sans', system-ui, sans-serif", color: 'var(--mute)'}}>
            Drag sideways to spin, up or down to tilt
          </small>
        </h3>
        <h3>₹{dish.price}</h3>
      </div>
    </>
  );
}
