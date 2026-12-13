(() => {
  const page = document.querySelector('.memory-page');
  const plant = page.querySelector('.p2-plant');
  const base = plant.querySelector('.p2-plant-base');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // Pixel coordinates in the source bitmaps. Each anchor sits inside opaque paint.
  const leaves = [
    { selector: '.p2-leaf-left', sourceSize: [1152, 1835], leafJoint: [789, 260], stemJoint: [249, 430], ink: [0, 0, 878, 1835], angle: -2.4, duration: 2300 },
    { selector: '.p2-leaf-right', sourceSize: [1453, 1957], leafJoint: [470, 445], stemJoint: [560, 224], ink: [356, 0, 1097, 1957], angle: 1.85, duration: 2830 },
  ];

  function fit(image, width, height) {
    const scale = Math.min(image.clientWidth / width, image.clientHeight / height);
    return {
      scale,
      x: (image.clientWidth - width * scale) / 2,
      y: (image.clientHeight - height * scale) / 2,
    };
  }

  for (const leaf of leaves) {
    const wrapper = plant.querySelector(leaf.selector);
    const image = wrapper.querySelector('img');
    let motion;
    let hovering = false;

    function placeJoint() {
      if (!base.naturalWidth || !image.naturalWidth) return;
      const stem = fit(base, 813, 1718);
      const fitted = fit(image, ...leaf.sourceSize);
      const jointX = fitted.x + leaf.leafJoint[0] * fitted.scale;
      const jointY = fitted.y + leaf.leafJoint[1] * fitted.scale;
      const baseStyle = getComputedStyle(base);
      const leafStyle = getComputedStyle(wrapper);
      const x = parseFloat(baseStyle.left) + stem.x + leaf.stemJoint[0] * stem.scale;
      const y = parseFloat(baseStyle.top) + stem.y + leaf.stemJoint[1] * stem.scale;
      const [inkX, inkY, inkWidth, inkHeight] = leaf.ink;
      const values = {
        'leaf-x': x - parseFloat(leafStyle.left) - jointX,
        'leaf-y': y - parseFloat(leafStyle.top) - jointY,
        'joint-x': jointX,
        'joint-y': jointY,
        'ink-left': fitted.x + inkX * fitted.scale,
        'ink-top': fitted.y + inkY * fitted.scale,
        'ink-width': inkWidth * fitted.scale,
        'ink-height': inkHeight * fitted.scale,
      };
      for (const [property, value] of Object.entries(values)) {
        wrapper.style.setProperty(`--${property}`, `${value}px`);
      }
    }

    function currentAngle() {
      const matrix = getComputedStyle(image).transform;
      if (matrix === 'none') return 0;
      const { a, b } = new DOMMatrixReadOnly(matrix);
      return Math.atan2(b, a) * 180 / Math.PI;
    }

    function startSway() {
      if (!hovering || reducedMotion.matches) return;
      const from = currentAngle();
      motion?.cancel();
      motion = image.animate([
        { transform: `rotate(${from}deg)`, easing: 'ease-in-out' },
        { transform: `rotate(${leaf.angle}deg)` },
      ], { duration: 680, fill: 'forwards' });
      const entry = motion;
      entry.onfinish = () => {
        if (!hovering || motion !== entry) return;
        motion = image.animate([
          { transform: `rotate(${leaf.angle}deg)`, easing: 'ease-in-out' },
          { transform: `rotate(${leaf.angle * -.55}deg)`, easing: 'ease-in-out' },
          { transform: `rotate(${leaf.angle}deg)` },
        ], { duration: leaf.duration, iterations: Infinity });
        entry.cancel();
      };
    }

    function returnLeaf() {
      const from = currentAngle();
      motion?.cancel();
      motion = image.animate([{ transform: `rotate(${from}deg)` }, { transform: 'rotate(0deg)' }], {
        duration: reducedMotion.matches ? 0 : 540,
        easing: 'cubic-bezier(.2,.65,.35,1)',
      });
    }

    wrapper.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
      hovering = true;
      startSway();
    });
    wrapper.addEventListener('pointerleave', () => {
      if (!hovering) return;
      hovering = false;
      returnLeaf();
    });
    reducedMotion.addEventListener('change', () => reducedMotion.matches ? returnLeaf() : startSway());
    const observer = new ResizeObserver(placeJoint);
    observer.observe(plant);
    base.addEventListener('load', placeJoint);
    image.addEventListener('load', placeJoint);
    page.addEventListener('site:leave', () => {
      hovering = false;
      motion?.cancel();
    });
    placeJoint();
  }

  function onHover(item, play) {
    item.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse' || event.pointerType === 'pen') play();
    });
  }

  for (const bird of page.querySelectorAll('.p2-bird')) {
    onHover(bird, () => {
      if (bird.hasAttribute('data-departing')) return;
      bird.setAttribute('data-departing', '');
      const bounds = bird.getBoundingClientRect();
      const x = -bounds.right - 40;
      if (reducedMotion.matches) {
        bird.hidden = true;
        return;
      }
      const flaps = bird.querySelector('img').animate([
        { transform: 'translateY(0)' },
        { transform: 'translateY(-3px)' },
        { transform: 'translateY(0)' },
      ], { duration: 180, iterations: Infinity, easing: 'ease-in-out' });
      const flight = bird.animate([
        { transform: 'translate(0, 0)' },
        { transform: `translate(${x}px,${-Math.abs(x) * .33}px)` },
      ], { duration: 680, easing: 'cubic-bezier(.32,.08,.55,1)', fill: 'forwards' });
      flight.onfinish = () => {
        bird.hidden = true;
        flaps.cancel();
        flight.cancel();
      };
    });
  }

  const coffee = page.querySelector('.p2-coffee');
  const cup = coffee.querySelector('img');
  let hop;
  onHover(coffee, () => {
    if (hop || reducedMotion.matches) return;
    const height = Math.min(36, coffee.clientHeight * .24);
    hop = cup.animate([
      { transform: 'translateY(0) rotate(0)', offset: 0, easing: 'cubic-bezier(.15,.7,.35,1)' },
      { transform: `translateY(-${height}px) rotate(-3deg)`, offset: .36, easing: 'cubic-bezier(.52,0,.83,.48)' },
      { transform: 'translateY(0) rotate(1deg)', offset: .68, easing: 'ease-out' },
      { transform: `translateY(-${height * .12}px) rotate(-.5deg)`, offset: .78, easing: 'ease-in' },
      { transform: 'translateY(0) rotate(0)', offset: 1 },
    ], { duration: 560 });
    const current = hop;
    const clear = () => { if (hop === current) hop = null; };
    current.finished.then(clear,clear);
  });

  for (const item of page.querySelectorAll('.interactive-item')) {
    onHover(item, () => {
      if (!reducedMotion.matches) item.classList.add('is-shaking');
    });
    item.addEventListener('animationend', () => item.classList.remove('is-shaking'));
  }
  page.addEventListener('site:leave', () => {
    hop?.cancel();
    hop = null;
    for (const bird of page.querySelectorAll('.p2-bird')) {
      for (const animation of bird.getAnimations({subtree:true})) {
        animation.onfinish = null;
        animation.cancel();
      }
      bird.hidden = false;
      bird.removeAttribute('data-departing');
    }
    for (const item of page.querySelectorAll('.is-shaking')) item.classList.remove('is-shaking');
  });
})();

(() => {
  const path = document.querySelector('.book-footstep-path');
  const steps = path.parentElement.querySelectorAll('image');
  const length = path.getTotalLength();
  const endInset = 12;
  const stride = (length - 2 * endInset) / (steps.length - 1);
  const mapScale = .83 * 1080 / 956;
  steps.forEach((step, index) => {
    const distance = endInset + index * stride;
    const { x, y } = path.getPointAtLength(distance);
    const before = path.getPointAtLength(distance - 6);
    const after = path.getPointAtLength(distance + 6);
    const tangent = Math.atan2(after.y - before.y, after.x - before.x) * 180 / Math.PI;
    step.setAttribute('transform', `translate(${x} ${y}) rotate(${tangent - Number(step.dataset.heading)}) scale(${1 / mapScale})`);
  });
})();

