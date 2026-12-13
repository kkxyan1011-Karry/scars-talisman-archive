(() => {
  const overlay = document.getElementById('workshop');
  const originPage = document.querySelector('.talismans-page');
  const opener = document.querySelector('.talismans-workshop');
  const backButton = overlay.querySelector('.workshop-back');
  const createLink = overlay.querySelector('.workshop-create');
  const returnLink = document.querySelector('.creation-return');
  const collection = overlay.querySelector('.workshop-works');
  const pages = [...document.querySelectorAll('.cover-runway, .memory-page, .stories-page, .talismans-page')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // Each crop records the original width and the visible artwork bounds.
  // Positions and maximum extents are measured on the 1920 × 1080 composition.
  const works = [
    { file: "222.png", crop: [111, 0, 0, 111, 105], at: [315, 220, 134, -7], feedback: "sway" },
    { file: "28d7461b87845fb1c82b349093a9ab02 1.png", crop: [213, 20, 188, 165, 105], at: [690, 800, 178, -5], feedback: "press" },
    { file: "333.png", crop: [125, 0, 0, 125, 125], at: [1510, 410, 137, 9], feedback: "press" },
    { file: "4376acacc738b94067f6367589c8deb4 1.png", crop: [205, 55, 88, 90, 100], at: [520, 352, 112, -4], feedback: "press" },
    { file: "444.png", crop: [148, 16, 21, 125, 100], at: [858, 319, 162, 5], feedback: "sway" },
    { file: "4b11eb59fd889027c3a4931b0b36b51f 1.png", crop: [160, 28, 49, 104, 119], at: [1609, 221, 126, -8], feedback: "sway" },
    { file: "4b6122f04e8ccb507bc99902650a524e 1.png", crop: [215, 4, 132, 206, 101], at: [1370, 821, 186, 2], feedback: "sway" },
    { file: "73840e026390ebf338492461b06a377e 1.png", crop: [233, 42, 144, 142, 112], at: [374, 533, 158, -4], feedback: "press" },
    { file: "84eb5bf1892572fa3d532c2acef951cb 1.png", crop: [282, 80, 166, 72, 150], at: [510, 691, 114, 4], feedback: "sway" },
    { file: "949dd52eb252571760b05801458a337f 1.png", crop: [268, 92, 122, 79, 180], at: [1308, 300, 166, 6], feedback: "press" },
    { file: "a9f1275065a547e505b34f40569100c5 1.png", crop: [366, 56, 83, 264, 384], at: [1432, 622, 199, -8], feedback: "press" },
    { file: "b8e5398a043b5a8bdc3fdf515e524653 1.png", crop: [157, 8, 66, 140, 116], at: [1705, 534, 138, 6], feedback: "sway" },
    { file: "bf6c12d6b1a33dadf03b9f298c84026f 1.png", crop: [278, 68, 176, 125, 99], at: [772, 531, 137, -6], feedback: "sway" },
    { file: "cd270b261c57ab1532ffe35ff5dea97c 1.png", crop: [213, 37, 155, 138, 146], at: [170, 390, 144, 6], feedback: "sway" },
    { file: "cdb19487203dcded12b451064c5ac66f 1.png", crop: [254, 70, 165, 109, 99], at: [206, 780, 119, 8], feedback: "sway" },
    { file: "e5dc2ed7354c7f0524b2f481c3429662 1.png", crop: [244, 44, 123, 164, 146], at: [1667, 757, 156, -6], feedback: "press" },
    { file: "e9f813e2805a8ce99222ac4b64b6e5d6 1.png", crop: [180, 38, 37, 113, 107], at: [172, 585, 126, 7], feedback: "press" },
    { file: "f0ec293f8337a0038237b8a68e63b02a 1.png", crop: [250, 19, 119, 165, 172], at: [1080, 231, 155, 5], feedback: "press" },
    { file: "f3da76854bd63c3652af63d44d063065 1.png", crop: [277, 82, 143, 129, 123], at: [1170, 931, 115, -7], feedback: "press" },
    { file: "image 150.png", crop: [160, 47, 13, 101, 136], at: [414, 880, 144, 5], feedback: "press" },
    { file: "Mask group-1.png", crop: [98, 0, 0, 97, 146], at: [1658, 917, 148, -5], feedback: "sway" },
    { file: "Mask group-2.png", crop: [100, 0, 0, 100, 123], at: [1125, 590, 136, 8], feedback: "sway" },
    { file: "Mask group-3.png", crop: [87, 0, 0, 87, 163], at: [646, 193, 150, -4], feedback: "press" },
    { file: "Mask group.png", crop: [196, 0, 0, 196, 131], at: [946, 816, 190, -1], feedback: "sway" },
  ];
  let prepared = false;
  let pageOffsetOnOpen = 0;
  let touchCloseFallback;

  function clearCreateLink() {
    // Only move a piece if a taller canvas brings it into the fixed CTA.
    const pieces = [...collection.children];
    for (const piece of pieces) piece.style.removeProperty('--create-clearance');
    const button = createLink.getBoundingClientRect();
    const canvas = collection.closest('.workshop-canvas').getBoundingClientRect();
    const crosses = (a,b) => a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top;
    const margin = 5;
    for (const piece of pieces) {
      const bounds = piece.getBoundingClientRect();
      if (!crosses(bounds,button)) continue;
      const otherItems = pieces.filter(item=>item!==piece).map(item=>item.getBoundingClientRect());
      const offsets = [button.top-bounds.bottom-margin,button.bottom-bounds.top+margin];
      offsets.sort((a,b)=>Math.abs(a)-Math.abs(b));
      const offset = offsets.find(amount => {
        const moved = {left:bounds.left,right:bounds.right,top:bounds.top+amount,bottom:bounds.bottom+amount};
        return moved.top >= canvas.top && moved.bottom <= canvas.bottom &&
          !otherItems.some(item=>crosses(moved,item));
      });
      if (offset !== undefined) piece.style.setProperty('--create-clearance',`${offset}px`);
    }
  }

  function prepare(priority = 'auto') {
    if (prepared) return;
    prepared = true;
    for (const image of overlay.querySelectorAll('img[data-src]')) {
      image.fetchPriority = priority;
      image.decoding = 'async';
      image.src = image.dataset.src;
      if (priority === 'low') image.decode().catch(() => {});
    }
    for (const [order, {file, crop, at, feedback}] of works.entries()) {
      const [sourceWidth,left,top,width,height] = crop;
      const [x,y,extent,angle] = at;
      const piece = document.createElement('div');
      piece.className = 'workshop-piece';
      piece.dataset.feedback = feedback;
      piece.style.setProperty('--piece-x', `${x / 19.2}%`);
      piece.style.setProperty('--piece-y', `${y / 10.8}%`);
      piece.style.setProperty('--piece-width', extent * width / Math.max(width,height));
      piece.style.setProperty('--piece-angle', `${angle}deg`);
      piece.style.setProperty('--piece-order', order);
      piece.style.setProperty('--ink-aspect', `${width} / ${height}`);
      const ink = document.createElement('div');
      ink.className = 'workshop-piece-ink';
      const image = document.createElement('img');
      image.fetchPriority = priority;
      image.decoding = 'async';
      image.src = 'assets/workshop/works/' + encodeURIComponent(file);
      image.alt = `Clay work ${order + 1}`;
      image.draggable = false;
      image.style.width = `${sourceWidth / width * 100}%`;
      image.style.left = `${-left / width * 100}%`;
      image.style.top = `${-top / height * 100}%`;
      ink.append(image);
      if (priority === 'low') image.decode().catch(() => {});
      piece.append(ink);
      collection.append(piece);

      let animation;
      const isPress = feedback === 'press';
      piece.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch' || reducedMotion.matches) return;
        const from = getComputedStyle(ink).transform;
        animation?.cancel();
        const keyframes = isPress ? [
          {transform: from, easing: 'cubic-bezier(.25,.6,.45,1)'},
          {transform: 'scale(1.07,.92)', offset: .3, easing: 'ease-in-out'},
          {transform: 'scale(.98,1.02)', offset: .67, easing: 'ease-out'},
          {transform: 'none'},
        ] : [
          {transform: from, easing: 'ease-out'},
          {transform: 'rotate(3deg)', offset: .26, easing: 'ease-in-out'},
          {transform: 'rotate(-2deg)', offset: .56, easing: 'ease-in-out'},
          {transform: 'rotate(.65deg)', offset: .8, easing: 'ease-out'},
          {transform: 'none'},
        ];
        animation = ink.animate(keyframes, {duration: isPress ? 650 : 780});
      });
      piece.addEventListener('pointerleave', () => {
        const from = getComputedStyle(ink).transform;
        animation?.cancel();
        if (from !== 'none' && !reducedMotion.matches) {
          animation = ink.animate([{transform: from}, {transform: 'none'}], {duration: 240, easing: 'ease-out'});
        }
      });
    }
    const canvas = overlay.querySelector('.workshop-canvas');
    new ResizeObserver(clearCreateLink).observe(canvas);
  }

  function resetPieceFeedback() {
    for (const ink of collection.querySelectorAll('.workshop-piece-ink')) {
      for (const animation of ink.getAnimations()) animation.cancel();
    }
  }

  function open() {
    prepare('high');
    resetPieceFeedback();
    pageOffsetOnOpen = -originPage.getBoundingClientRect().top;
    for (const page of pages) page.inert = true;
    overlay.inert = false;
    overlay.setAttribute('aria-hidden','false');
    replayPanelEntrance(overlay);
    clearCreateLink();
    overlay.scrollTop = 0;
    opener.setAttribute('aria-expanded','true');
    backButton.focus({preventScroll:true});
  }
  function close(restoreFocus = true, restoreScroll = true) {
    clearTimeout(touchCloseFallback);
    if (overlay.inert) return;
    overlay.inert = true;
    overlay.setAttribute('aria-hidden','true');
    overlay.classList.remove('is-open');
    for (const page of pages) page.inert = false;
    opener.setAttribute('aria-expanded','false');
    if (restoreScroll) {
      const top = scrollY + originPage.getBoundingClientRect().top + pageOffsetOnOpen;
      window.scrollTo({top,behavior:'instant'});
    }
    if (restoreFocus) opener.focus({preventScroll:true});
  }
  let previewTimer;
  function previewWorkshop() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => prepare('low'), 480);
  }
  originPage.addEventListener('site:enter', previewWorkshop);
  originPage.addEventListener('site:leave', () => clearTimeout(previewTimer));
  if (originPage.hasAttribute('data-page-active')) previewWorkshop();
  opener.addEventListener('pointerenter', () => prepare('low'), {once:true});
  opener.addEventListener('focus', () => prepare('low'), {once:true});
  opener.addEventListener('click', open);
  originPage.addEventListener('site:leave', () => close(false,false));
  backButton.addEventListener('click', () => close());
  backButton.addEventListener('pointerup', event => {
    if (event.pointerType === 'touch' &&
        document.elementFromPoint(event.clientX,event.clientY)?.closest('.workshop-back') === backButton) {
      // Some touch browsers suppress the click immediately after a swipe.
      // Keep the overlay in place until that click arrives or times out.
      clearTimeout(touchCloseFallback);
      touchCloseFallback = setTimeout(close,330);
    }
  });
  createLink.addEventListener('click', event => {
    event.preventDefault();
    close(false);
    showPage(5,true);
    returnLink.focus({preventScroll:true});
  });
  returnLink.addEventListener('click', event => {
    event.preventDefault();
    showPage(4,true,false);
    open();
  });
  overlay.addEventListener('keydown', event => {
    if (document.querySelector('.about-panel.is-open')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
    if (event.key !== 'Tab') return;
    const focusable = [...overlay.querySelectorAll('button:not(:disabled), a[href], [tabindex="0"]')];
    const boundary = event.shiftKey ? focusable[0] : focusable.at(-1);
    if (document.activeElement !== boundary) return;
    event.preventDefault();
    (event.shiftKey ? focusable.at(-1) : focusable[0]).focus();
  });
})();
