import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import config from './assets/cover-animation/animation-config.json';

gsap.registerPlugin(ScrollTrigger);

const runway = document.querySelector('.cover-runway');
const artwork = runway.querySelector('.cover-layers');
const artFrame = artwork.closest('.center-art');
const stationary = runway.querySelector('.cover-static');
const intro = runway.querySelector('.intro');
const button = runway.querySelector('.explore-button');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const ns = 'http://www.w3.org/2000/svg';
const { viewBox, rig, pixelsPerSceneUnit } = config;
const orderedLayers = [...config.layers].sort((a, b) => a.zIndex - b.zIndex);
const parts = new Map();
const loading = [];
const compactLayers = [];
const needsFullArtwork = () => artFrame.getBoundingClientRect().width * devicePixelRatio > 1500;
let timeline;

function svg(parent, name, attributes = {}) {
  const node = document.createElementNS(ns, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent.append(node);
  return node;
}

function addLayer(parent, layer) {
  const wrapper = svg(parent, 'g', { 'data-art-layer': layer.id });
  const image = svg(wrapper, 'image', {
    x: layer.x / pixelsPerSceneUnit,
    y: layer.y / pixelsPerSceneUnit,
    width: layer.width / pixelsPerSceneUnit,
    height: layer.height / pixelsPerSceneUnit,
  });
  loading.push(new Promise((resolve, reject) => {
    image.addEventListener('load', resolve, { once: true });
    image.addEventListener('error', reject, { once: true });
  }));
  const compact = layer.compactFile && !needsFullArtwork();
  image.setAttribute('href', `assets/cover-refined/layers/${compact ? layer.compactFile : layer.file}`);
  if (compact) compactLayers.push({image, file: layer.file});
  parts.set(layer.id, { node: wrapper, anchor: layer.anchorScene });
  return wrapper;
}

function revealMask(defs, id, d, width) {
  const mask = svg(defs, 'mask', {
    id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: viewBox.width, height: viewBox.height,
  });
  return svg(mask, 'path', { d, pathLength: 1, class: 'cover-draw', 'stroke-width': width });
}

for (const layer of [stationary, artwork]) {
  layer.setAttribute('viewBox', [viewBox.x, viewBox.y, viewBox.width, viewBox.height].join(' '));
}
const defs = svg(artwork, 'defs');
const stemPath = revealMask(defs, 'cover-stem-reveal', rig.stemPath, 117);
stemPath.parentElement.setAttribute('height', rig.stemRoot.y + 24);
const leafPath = revealMask(defs, 'cover-leaf-reveal', 'M 622 304 C 581 270 569 207 624 175 C 673 150 737 183 746 58', 116);
const wristClip = svg(defs, 'clipPath', { id: 'cover-wrists' });
svg(wristClip, 'path', { d: rig.handGroupClipPath });
const budClip = svg(defs, 'clipPath', { id: 'cover-bud-reveal' });
const budWindow = svg(budClip, 'circle', { cx: rig.stemTip.x, cy: rig.stemTip.y, r: 0 });

let corolla;
let wrists;
for (const layer of orderedLayers) {
  if (layer.id === 'circle-background') {
    addLayer(stationary, layer);
    continue;
  }
  if (rig.corollaMembers.includes(layer.id)) {
    corolla ??= svg(artwork, 'g', { 'data-growth-head': '' });
    const part = addLayer(corolla, layer);
    if (layer.id === 'flower-center' || layer.id === 'flower-collar') {
      part.setAttribute('clip-path', 'url(#cover-bud-reveal)');
    }
    continue;
  }
  if (layer.id.startsWith('hand-')) {
    wrists ??= svg(artwork, 'g', { 'clip-path': 'url(#cover-wrists)' });
    addLayer(wrists, layer);
    continue;
  }
  const part = addLayer(artwork, layer);
  if (layer.id === 'stem') part.setAttribute('mask', 'url(#cover-stem-reveal)');
  if (layer.id === 'leaf-01') {
    // The mask moves with the leaf, around the same stem joint.
    part.firstElementChild.setAttribute('mask', 'url(#cover-leaf-reveal)');
  }
}

const petalOrder = [
  ['petal-04', 27], ['petal-03', 22], ['petal-02', 25],
  ['petal-05', -25], ['petal-01', -23],
];
const stemLength = stemPath.getTotalLength();

function phase(value, start, end) {
  return Math.min(1, Math.max(0, (value - start) / (end - start)));
}

function soften(value) {
  return value * value * (3 - 2 * value);
}

function easeArticulation(value) {
  const smooth = value ** 3 * (10 + value * (6 * value - 15));
  return .48 * soften(value) + .52 * smooth;
}

function smoothStemTip(value) {
  const edge = .10;
  if (value < edge) return value ** 2 / (2 * edge * (1 - edge));
  if (value > 1 - edge) return 1 - smoothStemTip(1 - value);
  return (value - edge / 2) / (1 - edge);
}

function articulation(part, angle, dx = 0, dy = 0, scale = 1) {
  const { x, y } = part.anchor;
  part.node.setAttribute('transform',
    `translate(${x + dx} ${y + dy}) rotate(${angle}) scale(${scale}) translate(${-x} ${-y})`);
}

function draw(path, amount) {
  path.style.strokeDashoffset = String(1 - amount);
  path.style.opacity = String(soften(phase(amount, 0, .055)));
}

function paint(p) {
  const closed = 1 - easeArticulation(phase(p, 0, .73));
  articulation(parts.get('hand-left'), 13 * closed, 12 * closed);
  articulation(parts.get('hand-right'), -12 * closed, -13 * closed);

  const stemTime = phase(p, .015, .65);
  const stemGrowth = .78 * soften(stemTime) + .22 * smoothStemTip(stemTime);
  draw(stemPath, stemGrowth);
  const leafGrowth = soften(phase(stemGrowth, .70, .975));
  draw(leafPath, leafGrowth);
  articulation(parts.get('leaf-01'), -11 * (1 - leafGrowth));

  const tip = stemPath.getPointAtLength(stemLength * stemGrowth);
  corolla.setAttribute('transform', `translate(${tip.x - rig.stemTip.x} ${tip.y - rig.stemTip.y})`);
  corolla.style.opacity = String(soften(phase(stemGrowth, .865, .96)));
  budWindow.setAttribute('r', String(216 * soften(phase(p, .49, .68))));

  petalOrder.forEach(([id, angle], i) => {
    const start = .52 + i * .025;
    const open = easeArticulation(phase(p, start, start + .162));
    const petal = parts.get(id);
    articulation(petal, angle * (1 - open), 0, 0, .66 + .34 * open);
    petal.node.style.opacity = String(soften(phase(p, start, start + .063)));
  });

  runway.style.setProperty('--cover-intro', soften(phase(p, .848, .925)));
  runway.style.setProperty('--cover-cta', soften(phase(p, .921, .992)));
  intro.setAttribute('aria-hidden', String(p <= .848));
  button.disabled = p < .985;
}

function setup() {
  timeline?.scrollTrigger?.kill();
  timeline?.kill();
  timeline = null;
  runway.classList.toggle('is-growing', !reducedMotion.matches);
  if (reducedMotion.matches) {
    paint(1);
    intro.removeAttribute('aria-hidden');
    return;
  }

  const state = { progress: 0 };
  paint(0);
  timeline = gsap.timeline({
    onUpdate: () => paint(state.progress),
    scrollTrigger: {
      trigger: runway,
      start: 'top top',
      end: () => `+=${parseFloat(getComputedStyle(runway, '::after').height)}`,
      scrub: true,
    },
  }).to(state, { progress: 1, duration: 1, ease: 'none' });
  timeline.scrollTrigger.refresh();
  timeline.scrollTrigger.update();
}

setup();
if (compactLayers.length) {
  const qualityObserver = new ResizeObserver(() => {
    if (!needsFullArtwork()) return;
    qualityObserver.disconnect();
    for (const {image, file} of compactLayers) {
      const full = new Image();
      full.src = `assets/cover-refined/layers/${file}`;
      full.decode().then(() => image.setAttribute('href', full.src), () => {});
    }
  });
  qualityObserver.observe(artFrame);
}
reducedMotion.addEventListener('change', setup);
Promise.all(loading).then(() => runway.classList.add('is-art-ready'), () => {
  // Keep the existing full illustration available if an individual artwork file fails to load.
});
