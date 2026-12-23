import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ExtrudeGeometry,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  Object3D,
  ShaderMaterial,
  Shape,
  Texture,
  Vector2,
  Vector3,
} from "three";
import { LOGO } from "@/lib/logo";

/**
 * How the 3D scenes are drawn (the landing page's stall, the sign-in screens' key): flat
 * fills with one hard shade, and an ink outline that stays the same width on screen
 * however far away a thing is. GATE: IDEA-WP-22-7, IDEA-WP-22-13
 */

export const INK = "#0b0b10";
export const VIOLET = "#5b34d9";
export const DEEP = "#3f22a8";
export const NIGHT = "#2c1680";
export const LAVENDER = "#cdbfff";
export const LILAC = "#efeaff";
export const WHITE = "#ffffff";

/* ---------- small maths ---------- */

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** 0 before `a`, 1 after `b`, a straight line between. */
export const span = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Overshoots a little before it settles, like something popping into place. */
export const pop = (t: number) => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const c = 1.9;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
};
/** Nothing may be scaled to exactly zero: the matrix could not be inverted. */
export const size = (v: number) => Math.max(0.0001, v);

/* ---------- drawing on canvases, for the flat faces ---------- */

export type Pen = CanvasRenderingContext2D;

export function drawn(width: number, height: number, draw: (pen: Pen) => void): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("no 2d canvas");
  draw(pen);
  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 4;
  return texture;
}

export function drawK(pen: Pen, x: number, y: number, width: number, colour: string) {
  pen.save();
  pen.translate(x, y);
  pen.scale(width / 32, width / 32);
  pen.translate(-16.6, -16);
  pen.fillStyle = colour;
  for (const d of LOGO.strokes) pen.fill(new Path2D(d));
  pen.restore();
}

/* ---------- materials ---------- */

export const VERTEX = /* glsl */ `
  varying vec3 vView; varying vec3 vObject; varying vec2 vUv;
  void main() {
    vUv = uv; vObject = normal; vView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

export const FRAGMENT = /* glsl */ `
  uniform vec3 uFront; uniform vec3 uSide; uniform sampler2D uMap; uniform float uHasMap; uniform float uBoth;
  uniform sampler2D uLitMap; uniform float uLit;
  varying vec3 vView; varying vec3 vObject; varying vec2 vUv;
  vec3 picture(vec2 at) {
    vec3 plain = texture2D(uMap, at).rgb;
    return uLit > 0.0 ? mix(plain, texture2D(uLitMap, at).rgb, uLit) : plain;
  }
  void main() {
    vec3 base = uSide;
    if (vObject.z > 0.5) base = uHasMap > 0.5 ? picture(vUv) : uFront;
    else if (vObject.z < -0.5) base = uHasMap > 0.5 && uBoth > 0.5 ? picture(vec2(1.0 - vUv.x, vUv.y)) : uFront;
    float light = dot(normalize(vView), normalize(vec3(-0.45, 0.75, 0.62)));
    vec3 shade = base * vec3(0.74, 0.69, 0.9);
    gl_FragColor = vec4(mix(shade, base, smoothstep(0.1, 0.13, light)), 1.0);
  }`;

export const OUTLINE_VERTEX = /* glsl */ `
  attribute vec3 outward; uniform vec2 uScreen; uniform float uWidth;
  void main() {
    vec4 at = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vec2 away = (normalMatrix * outward).xy;
    at.xy += away / max(length(away), 0.001) * uWidth * 2.0 / uScreen * at.w;
    gl_Position = at;
  }`;

export const OUTLINE_FRAGMENT = /* glsl */ `
  uniform vec3 uInk;
  void main() { gl_FragColor = vec4(uInk, 1.0); }`;

export type Look = {
  /** the flat front, and the back unless `both` */
  front: string;
  side: string;
  map?: Texture;
  /** the picture when it is switched on: `uLit` goes from 0 to 1 */
  lit?: Texture;
  /** show the picture on the back as well */
  both?: boolean;
};

/* ---------- shapes ---------- */

export function roundedShape(w: number, h: number, r: number): Shape {
  const shape = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(x + w, y + h - r);
  shape.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  shape.lineTo(x + r, y + h);
  shape.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(x, y + r);
  shape.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return shape;
}

export function circleShape(r: number): Shape {
  return new Shape().absarc(0, 0, r, 0, Math.PI * 2, false) as Shape;
}

/** Points shared by several faces get one averaged direction, so the outline never splits at a corner. */
export function addOutward(geometry: BufferGeometry): BufferGeometry {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const sums = new Map<string, { sum: Vector3; seen: Set<string> }>();
  const keyOf = (i: number) =>
    `${position.getX(i).toFixed(3)},${position.getY(i).toFixed(3)},${position.getZ(i).toFixed(3)}`;
  for (let i = 0; i < position.count; i++) {
    const key = keyOf(i);
    const entry = sums.get(key) ?? { sum: new Vector3(), seen: new Set<string>() };
    const n = new Vector3(normal.getX(i), normal.getY(i), normal.getZ(i));
    const direction = `${n.x.toFixed(2)},${n.y.toFixed(2)},${n.z.toFixed(2)}`;
    if (!entry.seen.has(direction)) {
      entry.seen.add(direction);
      entry.sum.add(n);
    }
    sums.set(key, entry);
  }
  const outward = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    sums.get(keyOf(i))?.sum.clone().normalize().toArray(outward, i * 3);
  }
  geometry.setAttribute("outward", new BufferAttribute(outward, 3));
  return geometry;
}

/** A flat shape given thickness, centred, with the picture stretched edge to edge over its face. */
export function slab(shape: Shape, depth: number, curveSegments = 10): BufferGeometry {
  const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments });
  geometry.translate(0, 0, -depth / 2);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  if (box) {
    for (let i = 0; i < position.count; i++) {
      uv.setXY(
        i,
        (position.getX(i) - box.min.x) / (box.max.x - box.min.x),
        (position.getY(i) - box.min.y) / (box.max.y - box.min.y),
      );
    }
  }
  return addOutward(geometry);
}

/* ---------- making pieces ---------- */

/** One scene's paints: every piece in it shares the same ink outline. */
export function createToon() {
  const blank = new Texture();
  const outline = new ShaderMaterial({
    vertexShader: OUTLINE_VERTEX,
    fragmentShader: OUTLINE_FRAGMENT,
    uniforms: { uScreen: { value: new Vector2(1, 1) }, uWidth: { value: 2 }, uInk: { value: new Color(INK) } },
    side: BackSide,
  });

  function paint({ front, side, map, lit, both }: Look): ShaderMaterial {
    return new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        uFront: { value: new Color(front) },
        uSide: { value: new Color(side) },
        uMap: { value: map ?? blank },
        uHasMap: { value: map ? 1 : 0 },
        uLitMap: { value: lit ?? blank },
        uLit: { value: 0 },
        uBoth: { value: both ? 1 : 0 },
      },
    });
  }

  function outlined(geometry: BufferGeometry): Mesh {
    return new Mesh(geometry, outline);
  }

  function piece(geometry: BufferGeometry, material: ShaderMaterial): Group {
    const group = new Group();
    group.add(new Mesh(geometry, material), outlined(geometry));
    return group;
  }

  return { outline, paint, outlined, piece };
}
export type Toon = ReturnType<typeof createToon>;

/** A shop's roof: a striped slope, each stripe with its own scalloped hem to swing. */
export function awning({ paint, outlined, piece }: Toon, width: number, stripes: number): { roof: Group; hems: Object3D[] } {
  const stripeWidth = width / stripes;
  const roof = new Group();
  const slope = new Shape();
  slope.moveTo(0, 0.86);
  slope.lineTo(1.35, 0.04);
  slope.lineTo(1.35, -0.06);
  slope.lineTo(0, 0.42);
  slope.closePath();
  const panelOf = (w: number) => {
    const geometry = new ExtrudeGeometry(slope, { depth: w, bevelEnabled: false });
    geometry.translate(0, 0, -w / 2);
    geometry.rotateY(-Math.PI / 2);
    return addOutward(geometry);
  };
  const panel = panelOf(stripeWidth);
  // one outline round the whole roof; the stripes themselves have none
  roof.add(outlined(panelOf(width)));
  const hem = new Shape();
  hem.moveTo(-stripeWidth / 2, 0);
  hem.lineTo(-stripeWidth / 2, -0.16);
  hem.absarc(0, -0.16, stripeWidth / 2, Math.PI, Math.PI * 2, false);
  hem.lineTo(stripeWidth / 2, 0);
  hem.closePath();
  const hemSlab = slab(hem, 0.07, 8);
  const hems: Object3D[] = [];
  const pale = [paint({ front: LILAC, side: LILAC }), paint({ front: LAVENDER, side: LAVENDER })];
  const dark = [paint({ front: DEEP, side: DEEP }), paint({ front: NIGHT, side: NIGHT })];
  for (let i = 0; i < stripes; i++) {
    const [top, front] = i % 2 ? dark : pale;
    const x = (i - (stripes - 1) / 2) * stripeWidth;
    const stripe = new Mesh(panel, top);
    stripe.position.x = x;
    const flap = piece(hemSlab, front);
    flap.position.set(x, 0.03, 1.37);
    hems.push(flap);
    roof.add(stripe, flap);
  }

  return { roof, hems };
}
