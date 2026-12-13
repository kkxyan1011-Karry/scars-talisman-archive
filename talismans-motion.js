(() => {
  const stage = document.querySelector('.talismans-stage');
  const page = stage.closest('.talismans-page');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const svgNS = 'http://www.w3.org/2000/svg';
  const hands = [
    {
      art: stage.querySelector('.talismans-left'),
      flowers: [
        { head: [374, 123, 111, 71], stem: [[367,180],[362,229],[329,267],[291,334]], period: 2360 },
        { head: [444, 325, 66, 61], stem: [[436,357],[422,468],[380,557]], period: 2030 },
        { head: [304, 400, 29, 27], stem: [[299,413],[300,434],[287,458]], period: 1760 },
        { head: [103, 809, 57, 49], stem: [[135,837],[184,892],[252,969]], period: 2500 },
      ],
    },
    {
      art: stage.querySelector('.talismans-right'),
      flowers: [
        { head: [166, 152, 71, 59], stem: [[174,190],[177,235],[205,267],[256,350]], period: 2190 },
        { head: [92, 325, 94, 63], stem: [[103,376],[115,488],[163,587]], period: 2550 },
        { head: [63, 465, 36, 32], stem: [[85,485],[117,510]], period: 1820 },
        { head: [243, 422, 30, 27], stem: [[246,441],[252,467],[259,482]], period: 1930 },
      ],
    },
  ];

  const filters = document.createElementNS(svgNS, 'svg');
  filters.setAttribute('class', 'talismans-filter-defs');
  filters.setAttribute('aria-hidden', 'true');
  const definitions = document.createElementNS(svgNS, 'defs');
  filters.append(definitions);
  stage.append(filters);

  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => value * value * (3 - 2 * value);

  // A spatial displacement of the original composite keeps the pixels on
  // both sides of each flower joint connected. The root always stays neutral.
  function displacementMap({head, stem}, art) {
    const [cx,cy,rx,ry] = head;
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = Math.round(96 * art.height / art.width);
    const context = canvas.getContext('2d');
    const field = context.createImageData(canvas.width,canvas.height);
    const segments = stem.slice(1).map(([x,y],i) => {
      const [ax,ay] = stem[i];
      return {ax,ay,dx:x-ax,dy:y-ay};
    });
    for (let row=0; row<canvas.height; row++) {
      const y = (row+.5) / canvas.height * art.height;
      for (let column=0; column<canvas.width; column++) {
        const x = (column+.5) / canvas.width * art.width;
        const radius = Math.hypot((x-cx)/rx,(y-cy)/ry);
        let bend = ease(clamp((1.35-radius)/.7));
        for (let i=0; i<segments.length; i++) {
          const {ax,ay,dx,dy} = segments[i];
          const t = clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy));
          const progress = (i+t)/segments.length;
          const distance = Math.hypot(x-ax-dx*t,y-ay-dy*t);
          const stemBend = .74 * (1-ease(progress)) * ease(clamp(1-distance/24));
          bend = Math.max(bend,stemBend);
        }
        field.data.set([128 + Math.round(127*bend),128,128,255], (row*canvas.width+column)*4);
      }
    }
    context.putImageData(field,0,0);
    return canvas.toDataURL();
  }

  const interactions = hands.map(({art, flowers},index) => {
    const id = `talismans-bend-${index}`;
    const filter = document.createElementNS(svgNS,'filter');
    filter.setAttribute('id',id);
    filter.setAttribute('x','0');
    filter.setAttribute('y','0');
    filter.setAttribute('width','1');
    filter.setAttribute('height','1');
    filter.setAttribute('primitiveUnits','objectBoundingBox');
    filter.setAttribute('color-interpolation-filters','sRGB');
    const map = document.createElementNS(svgNS,'feImage');
    map.setAttribute('x','0');
    map.setAttribute('y','0');
    map.setAttribute('width','1');
    map.setAttribute('height','1');
    map.setAttribute('preserveAspectRatio','none');
    map.setAttribute('result','talismans-bend-field');
    const bend = document.createElementNS(svgNS,'feDisplacementMap');
    bend.setAttribute('in','SourceGraphic');
    bend.setAttribute('in2','talismans-bend-field');
    bend.setAttribute('xChannelSelector','R');
    bend.setAttribute('yChannelSelector','G');
    filter.append(map,bend);
    definitions.append(filter);

    let active;
    let hovered;
    let frame;
    let strength = 0;
    let updated = 0;
    let began = 0;
    const dimensions = {width:Number(art.getAttribute('width')),height:Number(art.getAttribute('height'))};

    function animate(now) {
      frame = 0;
      if (active && active !== hovered && strength === 0) {
        active = undefined;
        art.style.removeProperty('filter');
      }
      if (!active && hovered) {
        active = hovered;
        began = now;
        active.map ??= displacementMap(active,dimensions);
        map.setAttribute('href',active.map);
        art.style.filter = `url(#${id})`;
      }
      if (!active) return;
      const elapsed = Math.min(42,now-(updated || now));
      updated = now;
      const direction = active === hovered ? 1 : -1;
      strength = clamp(strength + direction * elapsed / (direction > 0 ? 420 : 640));
      const wave = Math.sin((now-began) * 2 * Math.PI / active.period);
      bend.setAttribute('scale',(.019 * ease(strength) * wave).toFixed(5));
      frame = requestAnimationFrame(animate);
    }

    return {
      hover(event) {
        const rect = art.getBoundingClientRect();
        const x = (event.clientX-rect.x) * dimensions.width / rect.width;
        const y = (event.clientY-rect.y) * dimensions.height / rect.height;
        hovered = flowers.find(({head:[cx,cy,rx,ry]}) => Math.hypot((x-cx)/rx,(y-cy)/ry) <= 1);
        if (hovered && !frame) frame = requestAnimationFrame(animate);
      },
      leave() { hovered = undefined; },
      reset() {
        cancelAnimationFrame(frame);
        frame = updated = strength = 0;
        active = hovered = undefined;
        art.style.removeProperty('filter');
      },
    };
  });

  stage.classList.add('has-motion');
  new IntersectionObserver(([entry]) => {
    stage.classList.toggle('is-in-view',entry.isIntersecting && page.hasAttribute('data-page-active'));
    if (!entry.isIntersecting) interactions.forEach(hand => hand.reset());
  }).observe(stage);
  page.addEventListener('site:enter', () => stage.classList.add('has-entered','is-in-view'));
  page.addEventListener('site:leave', () => {
    stage.classList.remove('is-in-view');
    interactions.forEach(hand => hand.reset());
  });
  page.addEventListener('site:exit-view', () => stage.classList.remove('has-entered'));
  if (page.hasAttribute('data-page-active')) stage.classList.add('has-entered');

  stage.addEventListener('pointermove',event => {
    if (reduceMotion.matches || event.pointerType === 'touch' || event.target.closest('button, .page-header')) {
      interactions.forEach(hand => hand.leave());
      return;
    }
    interactions.forEach(hand => hand.hover(event));
  },{passive:true});
  stage.addEventListener('pointerleave',() => interactions.forEach(hand => hand.leave()));
  reduceMotion.addEventListener('change',() => interactions.forEach(hand => hand.reset()));
})();
