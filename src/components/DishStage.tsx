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

  activeDishRef.current = dish;

  // Boot Three.js scene once
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, window.innerWidth < 640 ? 1.5 : 2),
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const width = el.clientWidth || 340;
    const height = el.clientHeight || 370;
    renderer.setSize(width, height, false);
    el.appendChild(renderer.domElement);

    const sc = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(35, width / Math.max(height, 1), 0.1, 50);
    let tilt = 0.43;
    const look = () => {
      cam.position.set(0, Math.sin(tilt) * 9, Math.cos(tilt) * 9);
      cam.up.set(0, Math.cos(tilt), -Math.sin(tilt));
      cam.lookAt(0, 0, 0);
    };
    look();

    sc.add(new THREE.HemisphereLight(0xffffff, 0x666655, 2.35));
    const dir = new THREE.DirectionalLight(0xffffff, 1.75);
    dir.position.set(3, 5, 4);
    sc.add(dir);

    rendererRef.current = renderer;
    sceneRef.current = sc;
    camRef.current = cam;

    let dragX: number | null = null;
    let dragY = 0;

    const onDown = (e: PointerEvent) => {
      dragX = e.clientX;
      dragY = e.clientY;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // iOS Safari may throw on synthetic/inactive pointerId
      }
    };
    const onMove = (e: PointerEvent) => {
      if (dragX !== null && groupRef.current) {
        groupRef.current.rotation.y += (e.clientX - dragX) * 0.012;
        tilt += (e.clientY - dragY) * 0.01;
        tilt = Math.max(-0.2, Math.min(1.3, tilt));
        dragX = e.clientX;
        dragY = e.clientY;
        look();
      }
    };
    const onUp = () => {
      dragX = null;
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };

    const onResize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, window.innerWidth < 640 ? 1.5 : 2),
      );
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('lostpointercapture', onUp);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    window.addEventListener('resize', onResize);

    const calm = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
    const vec = new THREE.Vector3();
    let rafId = 0;

    const orbit = () => {
      const g = groupRef.current;
      const ingEl = ingRef.current;
      if (!g || !ingEl) return;
      const W = el.clientWidth;
      const H = el.clientHeight;
      if (!W || !H) return;
      const children = Array.from(ingEl.children) as HTMLSpanElement[];
      const dItem = activeDishRef.current;
      const anchors =
        dItem.anchors && dItem.anchors.length >= children.length
          ? dItem.anchors
          : generateDefaultAnchors(children.length);
      const n = children.length || 1;
      children.forEach((tag, i) => {
        const [r, deg, h, col] = anchors[i] || [1.35, 0, 0];
        const a = g.rotation.y + (col ? (deg * Math.PI) / 180 : (i * 6.2832) / n);
        const R2 = Math.max(r, 1.15);
        vec.set(Math.sin(a) * R2, h, Math.cos(a) * R2).project(cam);
        tag.style.transform = `translate(${((vec.x + 1) / 2) * W - tag.offsetWidth / 2}px,${
          ((1 - vec.y) / 2) * H - 12
        }px)`;
        tag.style.opacity = String(0.8 + 0.2 * Math.cos(a));
        tag.style.zIndex = String(Math.round(50 + Math.cos(a) * 40));
      });
    };

    const loop = () => {
      rafId = requestAnimationFrame(loop);
      const g = groupRef.current;
      if (g && dragX === null && !calm && spinRef.current) {
        g.rotation.y += 0.006;
        if (sliderRef.current) {
          sliderRef.current.value = String((((g.rotation.y * 180) / Math.PI) % 360 + 360) % 360);
        }
      }
      orbit();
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

  // Swap active 3D dish model
  useEffect(() => {
    const sc = sceneRef.current;
    if (!sc) return;
    if (groupRef.current) {
      sc.remove(groupRef.current);
      disposeGroup(groupRef.current);
    }
    const g = buildDishModel(dish, true);
    sc.add(g);
    groupRef.current = g;
    spinRef.current = true;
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
        onInput={(e) => {
          spinRef.current = false;
          if (groupRef.current) {
            groupRef.current.rotation.y = (Number(e.currentTarget.value) * Math.PI) / 180;
          }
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
