import * as THREE from 'three';
import type {DishItem, DishShape} from '../types';

function addMesh(
  g: THREE.Group,
  geo: THREE.BufferGeometry,
  color: number,
  x = 0,
  y = 0,
  z = 0,
  extra: THREE.MeshStandardMaterialParameters = {},
): THREE.Mesh {
  const m = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({color, roughness: 0.6, ...extra}),
  );
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

function part(
  g: THREE.Group,
  geo: THREE.BufferGeometry,
  color: number,
  x = 0,
  y = 0,
  z = 0,
  extra: THREE.MeshStandardMaterialParameters = {},
): THREE.Mesh {
  const o = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({color, roughness: 0.45, ...extra}),
  );
  o.position.set(x, y, z);
  g.add(o);
  return o;
}

const ball = (
  g: THREE.Group,
  c: number,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
) => {
  const o = part(g, new THREE.SphereGeometry(1, 24, 18), c, x, y, z);
  o.scale.set(sx, sy, sz);
  return o;
};

const disc = (g: THREE.Group, c: number, r: number, h: number, y = 0) =>
  part(g, new THREE.CylinderGeometry(r, r, h, 36), c, 0, y);

const box = (
  g: THREE.Group,
  c: number,
  w: number,
  h: number,
  d: number,
  x = 0,
  y = 0,
  z = 0,
  e?: THREE.MeshStandardMaterialParameters,
) => part(g, new THREE.BoxGeometry(w, h, d), c, x, y, z, e);

const cyl = (a: number, b: number, h: number, s = 40, open = false) =>
  new THREE.CylinderGeometry(a, b, h, s, 1, open);

function makeLeaf(g: THREE.Group, c: number) {
  const geo = new THREE.RingGeometry(0.001, 1, 48, 8);
  const v = geo.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i);
    const y = v.getY(i);
    const r = Math.hypot(x, y);
    const a = Math.atan2(y, x);
    const k = 1 + 0.12 * Math.sin(a * 9) * r;
    v.setXYZ(i, x * k * 0.8, y * k, 0.22 * Math.sin(a * 7) * r * r + 0.3 * x * x);
  }
  geo.computeVertexNormals();
  part(g, geo, c, 0, 0, 0, {side: THREE.DoubleSide});
  box(g, 0xd5ee9a, 0.05, 1.5, 0.05, 0, 0, 0.04);
}

const drip = (g: THREE.Group, c: number) => {
  ball(g, c, 0, -0.2, 0, 0.55, 0.55, 0.55);
  part(g, new THREE.ConeGeometry(0.49, 0.85, 24), c, 0, 0.46);
};

const grains = (g: THREE.Group, c: number, geo: THREE.BufferGeometry, n: number, w: number) => {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const r = w * Math.sqrt(i / n);
    part(g, geo, c, Math.cos(a) * r, (((i * 7) % 11) - 5) * 0.09, Math.sin(a) * r).rotation.set(
      i,
      i * 2,
      i,
    );
  }
};

const powder = (g: THREE.Group, c: number) =>
  grains(g, c, new THREE.DodecahedronGeometry(0.11), 34, 0.8);

export const MAKE_INGREDIENT: Record<string, (g: THREE.Group) => void> = {
  leaf: (g) => makeLeaf(g, 0x62ad2c),
  basil: (g) => makeLeaf(g, 0x2f7d2a),
  cheese: (g) => {
    const q = new THREE.Shape();
    q.moveTo(-0.8, -0.8);
    q.lineTo(0.8, -0.8);
    q.lineTo(0.8, 0.8);
    q.lineTo(-0.8, 0.8);
    [
      [-0.3, 0.3, 0.2],
      [0.35, -0.1, 0.27],
      [-0.25, -0.45, 0.13],
    ].forEach(([x, y, r]) => {
      const h = new THREE.Path();
      h.absarc(x, y, r, 0, 6.29, true);
      q.holes.push(h);
    });
    part(
      g,
      new THREE.ExtrudeGeometry(q, {
        depth: 0.16,
        bevelThickness: 0.05,
        bevelSize: 0.05,
        bevelSegments: 2,
      }),
      0xffc21f,
    );
  },
  bun: (g) => {
    part(g, new THREE.SphereGeometry(1, 36, 18, 0, 6.29, 0, 1.571), 0xd48a35).scale.y = 0.7;
    disc(g, 0xf2d29a, 0.99, 0.12, -0.05);
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4;
      const t = 0.18 + i * 0.045;
      ball(
        g,
        0xfff0cc,
        Math.sin(t) * Math.cos(a),
        Math.cos(t) * 0.71,
        Math.sin(t) * Math.sin(a),
        0.07,
        0.035,
        0.045,
      );
    }
  },
  tomato: (g) => {
    disc(g, 0xc2200f, 1, 0.22);
    disc(g, 0xf4553b, 0.85, 0.25);
    disc(g, 0xffa184, 0.22, 0.27);
    for (let i = 0; i < 10; i++) {
      const a = i * 0.628;
      part(
        g,
        new THREE.SphereGeometry(0.07, 8, 6),
        0xffe39a,
        Math.cos(a) * 0.55,
        0.14,
        Math.sin(a) * 0.55,
      );
    }
  },
  bean: (g) => {
    ball(g, 0x5a3018, 0, 0, 0, 0.6, 0.9, 0.45);
    box(g, 0x1d0a02, 0.09, 1.45, 0.06, 0, 0, 0.44);
  },
  ice: (g) =>
    box(g, 0xd5f1ff, 1.2, 1.2, 1.2, 0, 0, 0, {
      transparent: true,
      opacity: 0.6,
      roughness: 0.05,
    }),
  cherry: (g) => {
    ball(g, 0xb80f2c, 0, -0.2, 0, 0.7, 0.68, 0.7);
    part(g, new THREE.CylinderGeometry(0.04, 0.04, 1, 8), 0x4f7a1d, 0.2, 0.8).rotation.z = -0.4;
  },
  choc: (g) => {
    box(g, 0x4a2313, 1.2, 1.6, 0.22);
    [-0.3, 0.3].forEach((x) =>
      [-0.4, 0.4].forEach((y) => box(g, 0x5c2e19, 0.48, 0.66, 0.14, x, y, 0.15)),
    );
  },
  berry: (g) => {
    ball(g, 0xd8153a, 0, 0.15, 0, 0.75, 0.55, 0.75);
    part(g, new THREE.ConeGeometry(0.73, 1, 28), 0xd8153a, 0, -0.4).rotation.x = 3.1416;
    disc(g, 0x3f8a24, 0.42, 0.08, 0.72);
  },
  donut: (g) => {
    part(g, new THREE.TorusGeometry(0.65, 0.34, 20, 40), 0xd9a05b);
    part(g, new THREE.TorusGeometry(0.65, 0.3, 20, 40), 0xf06c93, 0, 0, 0.1);
  },
  mango: (g) => {
    ball(g, 0xffac17, 0, 0, 0, 0.75, 1, 0.65);
    part(g, new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8), 0x5b3a12, 0, 1.05);
  },
  ginger: (g) => {
    ball(g, 0xc9a05c, 0, 0, 0, 0.8, 0.4, 0.4);
    ball(g, 0xc9a05c, -0.4, 0.35, 0, 0.28, 0.4, 0.28);
    ball(g, 0xc9a05c, 0.45, 0.25, 0, 0.3, 0.35, 0.3);
  },
  fry: (g) => box(g, 0xffc93c, 0.3, 1.8, 0.3),
  chilli: (g) => {
    part(g, new THREE.ConeGeometry(0.34, 1.8, 20), 0xd62012).rotation.x = 3.1416;
    part(g, new THREE.CylinderGeometry(0.07, 0.12, 0.4, 8), 0x3f8a24, 0, 1.05);
  },
  espresso: (g) => drip(g, 0x3d1c0a),
  milk: (g) => drip(g, 0xfffdf6),
  glaze: (g) => drip(g, 0xf0508a),
  sauce: (g) => drip(g, 0xe8862e),
  oil: (g) => drip(g, 0xd9b21c),
  foam: (g) => grains(g, 0xfff1d8, new THREE.SphereGeometry(0.28, 14, 10), 12, 0.6),
  cocoa: (g) => powder(g, 0x6b351a),
  flour: (g) => powder(g, 0xfff6e4),
  spice: (g) => powder(g, 0xc62c14),
  yeast: (g) => powder(g, 0xc9a268),
  salt: (g) => grains(g, 0xffffff, new THREE.OctahedronGeometry(0.13), 16, 0.7),
  sugar: (g) => grains(g, 0xffffff, new THREE.BoxGeometry(0.42, 0.42, 0.42), 4, 0.65),
  sprinkles: (g) =>
    [0xff4f7b, 0xffd23f, 0x3fa7d6, 0x78c850].forEach((c, k) => {
      for (let i = 0; i < 4; i++) {
        const a = (i * 4 + k) * 0.4;
        box(
          g,
          c,
          0.38,
          0.1,
          0.1,
          Math.cos(a * 2.4) * 0.7,
          Math.sin(a * 3) * 0.7,
          Math.sin(a) * 0.4,
        ).rotation.z = a * 2;
      }
    }),
  cream: (g) =>
    [
      [0.55, -0.35],
      [0.38, 0],
      [0.22, 0.3],
    ].forEach(([r, y]) => {
      part(g, new THREE.TorusGeometry(r, 0.22, 14, 28), 0xfff6e6, 0, y).rotation.x = 1.571;
    }),
  scoop: (g) => {
    ball(g, 0xfff0b8, 0, 0, 0, 0.8, 0.75, 0.8);
    part(g, new THREE.TorusGeometry(0.66, 0.17, 10, 28), 0xfff0b8, 0, -0.35).rotation.x = 1.571;
  },
  cardamom: (g) => {
    ball(g, 0x8fa64a, 0, 0, 0, 0.42, 0.85, 0.42);
    for (let i = 0; i < 3; i++) {
      const m = part(g, new THREE.TorusGeometry(0.42, 0.025, 6, 28), 0x697d30);
      m.scale.y = 2;
      m.rotation.y = i * 1.047;
    }
  },
  butter: (g) => {
    box(g, 0xffd84a, 1.4, 0.7, 0.8);
    box(g, 0xffe98c, 0.5, 0.12, 0.8, 0.35, 0.4, 0);
  },
  patty: (g) => {
    disc(g, 0x70401f, 1, 0.34);
    grains(g, 0x5f8f2c, new THREE.SphereGeometry(0.09, 8, 6), 9, 0.75);
  },
  dough: (g) => ball(g, 0xf0cf94, 0, 0, 0, 0.95, 0.7, 0.95),
  mozzarella: (g) => ball(g, 0xfffaf0, 0, 0, 0, 0.75, 0.68, 0.75),
  potato: (g) => {
    ball(g, 0xc99555, 0, 0, 0, 0.7, 1, 0.65);
    grains(g, 0x8a5c28, new THREE.SphereGeometry(0.04, 6, 4), 6, 0.6);
  },
};

export const AIR_PHYSICS: Record<string, [number, number, number]> = {
  leaf: [0.45, 0.7, 0.55],
  basil: [0.45, 0.7, 0.55],
  flour: [0.35, 0.3, 0.3],
  cocoa: [0.4, 0.3, 0.3],
  spice: [0.4, 0.3, 0.3],
  yeast: [0.45, 0.3, 0.25],
  salt: [0.8, 0.5, 0.1],
  foam: [0.4, 0.2, 0.25],
  espresso: [1.25, 0, 0.03],
  milk: [1.2, 0, 0.03],
  glaze: [1.05, 0, 0.03],
  sauce: [1, 0, 0.03],
  oil: [1.1, 0, 0.03],
};

function makeTex(base: string, dots: string[], n: number, size: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  if (x) {
    x.fillStyle = base;
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < n; i++) {
      x.fillStyle = dots[i % dots.length];
      x.beginPath();
      x.ellipse(
        Math.random() * 256,
        Math.random() * 256,
        Math.random() * size + 1,
        Math.random() * size * 0.6 + 1,
        Math.random() * 3,
        0,
        7,
      );
      x.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildDeluxeBurger(g: THREE.Group) {
  const mat = (
    geo: THREE.BufferGeometry,
    o: THREE.MeshStandardMaterialParameters,
    y = 0,
  ) => {
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({roughness: 0.55, ...o}),
    );
    m.position.y = y;
    g.add(m);
    return m;
  };
  const lathe = (pts: [number, number][], segs = 40) =>
    new THREE.LatheGeometry(
      pts.map(([x, y]) => new THREE.Vector2(x, y)),
      segs,
    );
  const sheet = (r0: number, r1: number, f: (a: number, k: number) => number, radialSegs = 64) => {
    const geo = new THREE.RingGeometry(r0, r1, radialSegs, 5);
    const v = geo.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const x = v.getX(i);
      const z = v.getY(i);
      const r = Math.hypot(x, z);
      const a = Math.atan2(z, x);
      const k = (r - r0) / (r1 - r0);
      const w = 1 + 0.05 * Math.sin(a * 11) * k;
      v.setXYZ(i, x * w, f(a, k), z * w);
    }
    geo.computeVertexNormals();
    return geo;
  };

  // Plate
  mat(
    lathe([
      [0, -1.1],
      [1.85, -1.1],
      [2.15, -0.9],
      [2.08, -0.88],
      [1.8, -0.98],
      [0, -0.98],
    ]),
    {
      map: makeTex('#f4f7fa', ['#1f6fb2', '#3b8fd0'], 260, 11),
      roughness: 0.25,
      side: THREE.DoubleSide,
    },
  );
  // Bottom bun
  mat(
    lathe([
      [0, -0.97],
      [1.25, -0.96],
      [1.38, -0.82],
      [1.34, -0.66],
      [0, -0.64],
    ]),
    {map: makeTex('#dfa45c', ['#c98a42', '#edbd7c'], 500, 4)},
  );

  // Shared house sauce material
  const sauceMat = new THREE.MeshStandardMaterial({
    color: 0xf0a983,
    roughness: 0.3,
    side: THREE.DoubleSide,
  });
  const lowerSauce = new THREE.Mesh(
    sheet(0.001, 1.42, (a, k) => -0.62 + 0.03 * Math.sin(a * 9) * k, 48),
    sauceMat,
  );
  g.add(lowerSauce);

  // Grilled patty
  const pg = new THREE.CylinderGeometry(1.4, 1.4, 0.3, 40, 2);
  const v = pg.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i);
    const y = v.getY(i);
    const z = v.getZ(i);
    const n = 1 + 0.045 * Math.sin(x * 23 + y * 31) * Math.cos(z * 19);
    v.setXYZ(i, x * n, y * n, z * n);
  }
  pg.computeVertexNormals();
  mat(
    pg,
    {map: makeTex('#4a2413', ['#170a05', '#6e3a1e', '#2a1208'], 900, 6), roughness: 0.4},
    -0.46,
  );

  // Melted cheddar
  mat(
    sheet(
      0.001,
      1.52,
      (a, k) =>
        -0.27 - (k > 0.75 ? (k - 0.75) * (0.5 + 1.1 * Math.pow(Math.abs(Math.sin(a * 2)), 6)) : 0),
      56,
    ),
    {color: 0xffb312, roughness: 0.3, side: THREE.DoubleSide},
  );

  // Caramelised onions rendered as 1 InstancedMesh (1 draw call instead of 90!)
  const onionCount = 72;
  const onionGeo = new THREE.TorusGeometry(0.16, 0.038, 5, 12, 3.6);
  const onionMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.25,
  });
  const onions = new THREE.InstancedMesh(onionGeo, onionMat, onionCount);
  const dummy = new THREE.Object3D();
  const onionColors = [
    new THREE.Color(0xc98a3c),
    new THREE.Color(0xe4b76a),
    new THREE.Color(0x9a5a22),
  ];
  for (let i = 0; i < onionCount; i++) {
    const a = i * 2.4;
    const r = 1.45 * Math.sqrt((i + 1) / onionCount);
    const scale = (0.14 + (i % 4) * 0.03) / 0.16;
    dummy.position.set(
      Math.cos(a) * r,
      -0.14 + (i % 5) * 0.035,
      Math.sin(a) * r,
    );
    dummy.rotation.set(1.57 + Math.sin(i) * 0.5, Math.cos(i) * 0.4, i);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    onions.setMatrixAt(i, dummy.matrix);
    onions.setColorAt(i, onionColors[i % 3]);
  }
  onions.instanceMatrix.needsUpdate = true;
  if (onions.instanceColor) onions.instanceColor.needsUpdate = true;
  g.add(onions);

  // Tomato slice
  mat(new THREE.CylinderGeometry(1.42, 1.42, 0.22, 40), {color: 0xd92a1c, roughness: 0.2}, 0.18);

  // Lettuce layers
  [
    [0.4, 0, 0x3f8f1f],
    [0.54, 1.3, 0x6db52b],
  ].forEach(([h, p, c]) =>
    mat(
      sheet(
        0.3,
        1.65,
        (a, k) => h + k * k * (0.15 * Math.sin(a * 17 + p) + 0.09 * Math.sin(a * 7 + p)),
        64,
      ),
      {color: c, roughness: 0.7, side: THREE.DoubleSide},
    ),
  );

  // Upper house sauce + drips sharing one material & one geometry
  const upperSauce = new THREE.Mesh(
    sheet(0.001, 1.34, (a, k) => 0.7 + 0.03 * Math.sin(a * 6) * k, 44),
    sauceMat,
  );
  g.add(upperSauce);

  const dripGeo = new THREE.SphereGeometry(0.1, 10, 8);
  [
    [0.2, 0.4],
    [1.1, 0.25],
    [2.5, 0.35],
    [4, 0.2],
    [5.2, 0.3],
  ].forEach(([a, len]) => {
    [
      [0.7, len],
      [-0.6, len * 0.6],
    ].forEach(([top, l]) => {
      const o = new THREE.Mesh(dripGeo, sauceMat);
      o.position.set(Math.sin(a) * 1.37, top - l / 2, Math.cos(a) * 1.37);
      o.scale.set(1, l * 6, 0.6);
      g.add(o);
    });
  });

  // Top brioche bun
  mat(
    lathe([
      [0, 0.72],
      [1.3, 0.73],
      [1.47, 0.86],
      [1.45, 1.08],
      [1.3, 1.4],
      [1, 1.66],
      [0.55, 1.83],
      [0, 1.89],
    ]),
    {map: makeTex('#b9661f', ['#c97a2c', '#a65516', '#d8934a'], 700, 5), roughness: 0.32},
  );

  // Pickles sharing one geometry and one material
  const pickleGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.09, 20);
  const pickleMat = new THREE.MeshStandardMaterial({
    map: makeTex('#9a9a2c', ['#c6c45a', '#6f7418'], 120, 7),
    roughness: 0.3,
  });
  [
    [-1.8, 0.25],
    [-1.72, -0.3],
    [-1.55, 0.75],
  ].forEach(([x, z], i) => {
    const o = new THREE.Mesh(pickleGeo, pickleMat);
    o.position.set(x, -0.82 + i * 0.04, z);
    o.rotation.set(0.3 * i, 0, 0.45);
    g.add(o);
  });
}

export function buildDishModel(dish: DishItem, includeExtras = false): THREE.Group {
  const g = new THREE.Group();
  const t: DishShape = dish.shape;
  const c = dish.color;

  if (t === 'deluxe') {
    buildDeluxeBurger(g);
  } else {
    addMesh(g, cyl(2, 1.8, 0.12), 0xffffff, 0, -1);
    const clear = (o: THREE.Mesh) => {
      const m = o.material as THREE.MeshStandardMaterial;
      m.transparent = true;
      m.opacity = 0.22;
      m.depthWrite = false;
    };
    const layer = (rb: number, rt: number, y0: number, y1: number, col: number) =>
      addMesh(g, cyl(rt, rb, y1 - y0), col, 0, (y0 + y1) / 2);

    if (t === 'cup') {
      const chai = dish.name.toLowerCase().includes('chai');
      if (chai) {
        layer(0.68, 0.82, -0.92, -0.3, 0x8a4b25);
        layer(0.82, 0.97, -0.3, 0.36, 0xd2a070);
      } else {
        layer(0.68, 0.77, -0.92, -0.5, 0x3d1f10);
        layer(0.77, 0.89, -0.5, 0, 0xd9b48c);
        layer(0.89, 0.97, 0, 0.36, 0xfff4e0);
        addMesh(g, cyl(0.5, 0.5, 0.02), c || 0x6b3a1c, 0, 0.38);
      }
      clear(addMesh(g, cyl(1.03, 0.73, 1.36, 40, true), 0xffffff, 0, -0.26));
      addMesh(g, new THREE.TorusGeometry(0.4, 0.09, 12, 30), 0xe9ded0, 1, -0.2);
    }
    if (t === 'glass') {
      const mango = dish.name.toLowerCase().includes('mango');
      layer(0.57, 0.66, -0.93, -0.3, mango ? 0xfff0c8 : 0x4a2816);
      layer(0.66, 0.77, -0.3, 0.5, mango ? c || 0xffb522 : c || 0xc69a72);
      layer(0.77, 0.82, 0.5, 1, mango ? 0xffc94d : 0xb0825c);
      if (!mango) {
        [-0.4, 0, 0.4].forEach((x) =>
          addMesh(g, new THREE.BoxGeometry(0.28, 0.28, 0.28), 0xe8f6ff, x, 1.02, 0.3),
        );
      }
      clear(addMesh(g, cyl(0.88, 0.6, 2, 40, true), 0xffffff, 0, 0.05));
      addMesh(g, new THREE.SphereGeometry(0.55, 24, 16), 0xfff3da, 0, 1.2);
      addMesh(g, cyl(0.06, 0.06, 1.6, 8), 0x8a4b25, 0.45, 1.5).rotation.z = -0.3;
    }
    if (t === 'cake') {
      [-0.65, 0, 0.65].forEach((y) => {
        addMesh(g, cyl(1.3, 1.3, 0.5), c, 0, y * 0.9 - 0.3);
        addMesh(g, cyl(1.32, 1.32, 0.08), 0xf3d9b1, 0, y * 0.9);
      });
      addMesh(g, new THREE.SphereGeometry(0.25, 20, 14), 0xd0103a, 0, 0.6);
    }
    if (t === 'donut') {
      addMesh(g, new THREE.TorusGeometry(1, 0.45, 20, 48), 0xd9a05b, 0, -0.45).rotation.x =
        Math.PI / 2;
      addMesh(g, new THREE.TorusGeometry(1, 0.4, 20, 48), c, 0, -0.28).rotation.x = Math.PI / 2;
      for (let i = 0; i < 24; i++) {
        const a = i * 0.262;
        addMesh(
          g,
          new THREE.BoxGeometry(0.18, 0.06, 0.06),
          [0xffffff, 0xffd23f, 0x3fa7d6][i % 3],
          Math.cos(a) * (1 + (i % 2) * 0.15),
          0.13,
          Math.sin(a) * (1 + (i % 2) * 0.15),
        ).rotation.y = i * 2;
      }
    }
    if (t === 'burger') {
      const bun = 0xd6913f;
      addMesh(g, cyl(1.3, 1.2, 0.3), bun, 0, -0.82);
      addMesh(g, cyl(1.15, 1.15, 0.05), 0xe8862e, 0, -0.63);
      addMesh(g, cyl(1.45, 1.45, 0.14, 11), c, 0, -0.36);
      addMesh(g, cyl(1.3, 1.3, 0.26), 0x70401f, 0, 0.08);
      addMesh(g, new THREE.BoxGeometry(1.9, 0.1, 1.9), 0xffc933, 0, 0.55);
      addMesh(g, new THREE.SphereGeometry(1.3, 40, 20, 0, 7, 0, 1.57), bun, 0, 0.9).scale.y = 0.6;
    }
    if (t === 'pizza') {
      addMesh(g, cyl(1.7, 1.7, 0.2), 0xd9a05b, 0, -0.8);
      addMesh(g, cyl(1.5, 1.5, 0.06), c, 0, -0.68);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        const r = 0.3 + i * 0.12;
        addMesh(
          g,
          cyl(0.28, 0.28, 0.05, 16),
          i % 3 ? 0xfff0c2 : 0x3c7a2a,
          Math.cos(a) * r,
          -0.63,
          Math.sin(a) * r,
        );
      }
    }
    if (t === 'fries') {
      addMesh(g, cyl(0.95, 0.65, 1.2, 4), 0x8a4b25, 0, -0.33).rotation.y = 0.78;
      for (let i = 0; i < 22; i++) {
        addMesh(
          g,
          new THREE.BoxGeometry(0.13, 1.3, 0.13),
          c,
          Math.sin(i * 7) * 0.55,
          0.35 + (i % 4) * 0.12,
          Math.cos(i * 5) * 0.4,
        ).rotation.z = Math.sin(i * 3) * 0.25;
      }
    }
  }

  if (includeExtras) {
    if (t !== 'deluxe') {
      for (let i = 0; i < 8; i++) {
        const a = i * 0.785;
        addMesh(
          g,
          new THREE.SphereGeometry(i ? 0.07 : 0.14, 12, 10),
          i ? 0xd8a35a : 0xb8203c,
          Math.sin(a) * 1.82,
          -0.9,
          Math.cos(a) * 1.82,
        );
      }
      if (t === 'burger') {
        for (let i = 0; i < 24; i++) {
          const a = i * 2.4;
          const q = 0.2 + i * 0.045;
          addMesh(
            g,
            new THREE.SphereGeometry(0.055, 8, 6),
            0xfff0cc,
            Math.sin(q) * Math.cos(a) * 1.3,
            0.9 + Math.cos(q) * 0.79,
            Math.sin(q) * Math.sin(a) * 1.3,
          );
        }
        addMesh(g, cyl(0.025, 0.025, 1, 8), 0xe8d3a8, 0.5, 1.8);
        addMesh(g, new THREE.BoxGeometry(0.5, 0.28, 0.03), 0xd62012, 0.75, 2.15);
      }
      if (t === 'cake') {
        for (let i = 0; i < 6; i++) {
          const a = i * 1.047;
          addMesh(
            g,
            new THREE.SphereGeometry(0.17, 14, 10),
            0xfff3e0,
            Math.sin(a) * 0.9,
            0.62,
            Math.cos(a) * 0.9,
          );
        }
      }
      if (t === 'glass') {
        addMesh(g, cyl(0.34, 0.34, 0.09, 24), 0xffa51f, -0.85, 1.05).rotation.x = 1.571;
      }
    }

    (dish.anchors || []).forEach(([r, d, h, col]) => {
      if (col) {
        const a = (d * Math.PI) / 180;
        addMesh(
          g,
          new THREE.SphereGeometry(0.14, 16, 12),
          col,
          Math.sin(a) * r,
          h,
          Math.cos(a) * r,
        );
      }
    });
  }

  return g;
}

export function disposeGroup(g: THREE.Group | null | undefined): void {
  if (!g) return;
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();
  g.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) geos.add(mesh.geometry);
    if (mesh.material) {
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      list.forEach((m) => {
        mats.add(m);
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) texs.add(std.map);
      });
    }
  });
  texs.forEach((t) => t.dispose());
  mats.forEach((m) => m.dispose());
  geos.forEach((geo) => geo.dispose());
}
