const scriptVersion = new URL(document.currentScript.src).search;
const aboutPanel = document.querySelector('.about-panel');
const aboutToggle = aboutPanel.querySelector('.about-link');
const cursor = document.querySelector('.custom-cursor');
const coverPage = document.querySelector('.cover');
const memoryPage = document.querySelector('.memory-page');
const storiesPage = document.querySelector('.stories-page');
const talismansPage = document.getElementById('talismans');
const creationPage = document.getElementById('create-talisman');
const preservationPage = document.getElementById('preserve-talisman');
const clayDisplayPage = document.getElementById('my-talisman');
const talismanRender = document.getElementById('talisman-render');
const collectivePage = document.getElementById('collective-memory');
const endingPage = document.getElementById('ending');
const pageHashes = ['#cover', '#memories', '#stories', '#talismans', '#create-talisman', '#preserve-talisman', '#my-talisman', '#collective-memory', '#ending'];
const portfolioPages = [document.getElementById('cover'), memoryPage, storiesPage, talismansPage, creationPage, preservationPage, clayDisplayPage, collectivePage, endingPage];
const exploreButton = document.querySelector('.explore-button');
const bookModal = document.querySelector('.book-modal');
const bookTriggers = document.querySelectorAll('.book-trigger');
const bookFootsteps = bookModal.querySelector('.book-footsteps');
const scenePanel = document.querySelector('.scene-panel');
const sceneDetails = scenePanel.querySelectorAll('.scene-story');
const sceneClose = scenePanel.querySelector('.scene-panel-close');

const coverHeader = coverPage.querySelector('.page-header');
for (const header of document.querySelectorAll('[data-page-header]')) {
  header.append(...Array.from(coverHeader.children, child => child.cloneNode(true)));
}

let activePage = 1;
let pendingPage;
portfolioPages[0].setAttribute('data-page-active','');
const memoryBookState = {
  isBookOpen: false,
  selectedScene: null,
};
window.memoryBookState = memoryBookState;

let aboutOpener = null;

function replayPanelEntrance(panel) {
  panel.classList.remove('is-open');
  panel.style.transition = 'none';
  void panel.offsetWidth;
  panel.style.removeProperty('transition');
  panel.classList.add('is-open');
}

function openAbout(trigger) {
  if (aboutOpener) return;
  aboutOpener = trigger;
  loadArtwork(aboutPanel, 'panel');
  trigger.setAttribute('aria-expanded', 'true');
  aboutPanel.inert = false;
  aboutPanel.setAttribute('aria-hidden', 'false');
  replayPanelEntrance(aboutPanel);
  aboutPanel.scrollTop = 0;
  aboutToggle.focus({ preventScroll: true });
}

function closeAbout() {
  if (!aboutOpener) return;
  const trigger = aboutOpener;
  aboutOpener = null;
  trigger.setAttribute('aria-expanded', 'false');
  aboutPanel.classList.remove('is-open');
  aboutPanel.inert = true;
  aboutPanel.setAttribute('aria-hidden', 'true');
  trigger.focus({ preventScroll: true });
}

document.addEventListener('click', (event) => {
  const trigger = event.target.closest('.about-link');
  if (trigger) {
    if (aboutOpener) closeAbout();
    else if (!aboutPanel.contains(trigger)) openAbout(trigger);
    return;
  }
  if (aboutOpener && aboutPanel.contains(event.target) &&
      !event.target.closest('.about-copy')) closeAbout();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeAbout();
});

function activatePage(page) {
  warmPage(portfolioPages[page - 1], 'high');
  if (activePage === page) return;
  closeAbout();
  const leaving = portfolioPages[activePage - 1];
  leaving.removeAttribute('data-page-active');
  leaving.dispatchEvent(new Event('site:leave'));
  activePage = page;
  const entering = portfolioPages[page - 1];
  entering.setAttribute('data-page-active','');
  entering.dispatchEvent(new Event('site:enter'));
  queueAdjacentArtwork(page);
  schedulePageReveal();
}

function loadArtwork(container, group, priority = 'auto') {
  const artwork = container.querySelectorAll(`[data-${group}-src], [data-${group}-href]`);
  for (const image of artwork) {
    const attribute = image.localName === 'image' ? 'href' : 'src';
    const pending = `data-${group}-${attribute}`;
    if (attribute === 'src') {
      image.fetchPriority = priority;
      image.decoding = 'async';
      if (image.dataset.pageSrcset) image.srcset = image.dataset.pageSrcset;
    }
    image.setAttribute(attribute, image.getAttribute(pending));
    image.removeAttribute(pending);
    if (priority === 'low' && attribute === 'src') image.decode().catch(() => {});
  }
  return artwork;
}

const warmedPages = new WeakMap();

function warmPage(page, priority = 'low') {
  const previous = warmedPages.get(page);
  if (previous) {
    if (previous.priority === 'low' && priority === 'high') {
      previous.priority = priority;
      for (const image of previous.artwork) {
        if (image.localName === 'img') image.fetchPriority = priority;
      }
      if (previous.script) previous.script.fetchPriority = priority;
    }
    return;
  }
  page.setAttribute('data-art-requested', '');
  const state = { priority, artwork: loadArtwork(page, 'page', priority) };
  warmedPages.set(page, state);
  if (page === storiesPage) {
    state.script = document.createElement('script');
    state.script.fetchPriority = priority;
    state.script.src = 'stories.bundle.js' + scriptVersion;
    document.head.append(state.script);
  }
  page.dispatchEvent(new Event('site:warm'));
}

let adjacentTimer;
let extraTimer;

function queueAdjacentArtwork(page) {
  clearTimeout(adjacentTimer);
  clearTimeout(extraTimer);
  adjacentTimer = setTimeout(() => {
    const next = portfolioPages[page];
    if (page === 7) warmPage(talismanRender);
    if (next) warmPage(next);
  }, 180);

  const connection = navigator.connection;
  if (page > 1 && connection?.effectiveType === '4g' && !connection.saveData &&
      connection.downlink >= 5 && connection.rtt <= 200 && portfolioPages[page + 1]) {
    extraTimer = setTimeout(() => warmPage(portfolioPages[page + 1]), 1500);
  }
}

const artworkLead = Math.min(750, Math.round(document.documentElement.clientHeight * .75));
const upcomingArtwork = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    warmPage(entry.target, entry.boundingClientRect.top < entry.rootBounds.bottom - artworkLead
      ? 'high' : 'low');
    upcomingArtwork.unobserve(entry.target);
  }
}, { rootMargin: artworkLead + 'px 0px' });
for (const page of portfolioPages.slice(1)) upcomingArtwork.observe(page);
upcomingArtwork.observe(talismanRender);

const renderReveal = new IntersectionObserver(([entry]) => {
  if (entry.intersectionRatio >= .2) talismanRender.classList.add('is-visible');
  else if (entry.intersectionRatio < .01) talismanRender.classList.remove('is-visible');
}, {threshold: [.01, .2]});
renderReveal.observe(talismanRender);

const reducedPageMotion=matchMedia('(prefers-reduced-motion: reduce)');
const entryThreshold=.20;
const settledThreshold=.80;
const surfaces=portfolioPages.map((page,i)=>i===0?page.querySelector('.cover'):page);
const pageColours=surfaces.map(surface=>getComputedStyle(surface).backgroundColor);
const interlude=document.querySelector('.memory-interlude');
const desk=document.querySelector('.p2-table');
const deskStyle=getComputedStyle(desk);
const deskSeamColour=`color-mix(in srgb, ${deskStyle.backgroundColor}, ${deskStyle.getPropertyValue('--desk-tint-colour')} ${deskStyle.getPropertyValue('--desk-tint-amount')})`;
desk.style.setProperty('--desk-seam-colour',deskSeamColour);
interlude.style.setProperty('--seam-from',deskSeamColour);
interlude.style.setProperty('--seam-to',pageColours[2]);
for (let i=1;i<surfaces.length;i++) {
  // The memory and film interludes provide their own gradients.
  if(i===2 || i===7 || pageColours[i-1]===pageColours[i]) continue;
  const seam=document.createElement('div');
  const outgoing=i===3 || i===6 || i===7;
  seam.className=outgoing?'page-seam page-seam-bottom':'page-seam';
  seam.setAttribute('aria-hidden','true');
  seam.style.setProperty('--seam-from',pageColours[i-1]);
  seam.style.setProperty('--seam-to',pageColours[i]);
  (outgoing?surfaces[i-1]:surfaces[i]).prepend(seam);
}
const reveals=surfaces.map(()=>({last:0,present:false,settled:false,amount:-1}));
let unlockedPage=4;
let lastScroll=scrollY;
let direction=1;
let revealFrame=0;
let interludeProgress;
const mixRatio=(value,start,end)=>Math.min(1,Math.max(0,(value-start)/(end-start)));

function unlockThrough(page) {
  unlockedPage=Math.max(unlockedPage,page,page>=7?9:4);
  talismanRender.hidden=unlockedPage<7;
  for(let i=4;i<portfolioPages.length;i++) portfolioPages[i].hidden=i+1>unlockedPage;
}

function revealPage(i,fraction) {
  const {style}=surfaces[i], state=reveals[i];
  if(fraction>=.075) state.present=true;
  if(fraction<.075 && activePage!==i+1) {
    if(state.present) {
      state.present=false;
      portfolioPages[i].dispatchEvent(new Event('site:exit-view'));
    }
    state.settled=false;
  }
  if(fraction>=settledThreshold) state.settled=true;
  const surface=surfaces[i];
  if(reducedPageMotion.matches || state.settled || fraction<=0) {
    if(state.amount!==-1) {
      surface.removeAttribute('data-page-reveal');
      style.removeProperty('--reveal-content');
      style.removeProperty('--reveal-header');
      state.amount=-1;
    }
    return;
  }
  const amount=Math.round(fraction*1000)/1000;
  if(amount===state.amount) return;
  state.amount=amount;
  const contentProgress=mixRatio(fraction,.19,.58);
  style.setProperty('--reveal-content',contentProgress.toFixed(3));
  style.setProperty('--reveal-header',mixRatio(fraction,.18,.40).toFixed(3));
  surface.setAttribute('data-page-reveal','');
}

function showPage(page,push=false,smoothJump=push) {
  unlockThrough(page);
  const target=portfolioPages[page-1];
  warmPage(target, 'high');
  if(push) history.pushState({page},'',pageHashes[page-1]);
  const smooth=smoothJump && !reducedPageMotion.matches && Math.abs(target.getBoundingClientRect().top)>1;
  pendingPage=smooth?page:undefined;
  if(!smooth) activatePage(page);
  target.scrollIntoView({behavior:smooth?'smooth':'instant',block:'start'});
  schedulePageReveal();
}

exploreButton.addEventListener('click',()=>showPage(2,true));
window.addEventListener('popstate',event=>{
  const page=pageHashes.indexOf(location.hash)+1 || event.state?.page || 1;
  showPage(page);
});

function syncPageWithScroll() {
  revealFrame=0;
  if(document.querySelector('.collective-detail:not([hidden]), .about-panel.is-open, .workshop-overlay.is-open')) return;
  if(scrollY!==lastScroll) direction=scrollY>lastScroll?1:-1;
  lastScroll=scrollY;
  const height=document.documentElement.clientHeight;
  const bounds=interlude.getBoundingClientRect();
  const progress = mixRatio(height - bounds.top, 0, height + bounds.height).toFixed(3);
  if (progress !== interludeProgress) {
    interludeProgress = progress;
    interlude.style.setProperty('--interlude-progress', progress);
  }
  const fractions=portfolioPages.map(page=>{
    if(page.hidden) return 0;
    const bounds=page.getBoundingClientRect();
    if(!bounds.height) return 0;
    return Math.max(0,Math.min(height,bounds.bottom)-Math.max(0,bounds.top))/Math.min(height,bounds.height);
  });
  fractions.forEach((fraction,i)=>revealPage(i,fraction));

  let next=activePage;
  if(pendingPage) {
    if((pendingPage===1 && scrollY<=1) || (pendingPage!==1 && fractions[pendingPage-1]>=entryThreshold)) {
      next=pendingPage;
      activatePage(next);
    }
  } else {
    const entered=fractions.map((amount,i)=>({amount,i})).filter(({amount,i})=>
      amount>=entryThreshold && reveals[i].last<entryThreshold && (i+1-activePage)*direction>0);
    if(entered.length) next=entered.reduce((a,b)=>a.amount>b.amount?a:b).i+1;
    else if(fractions[activePage-1]<.12) {
      const peak=Math.max(...fractions);
      if(peak>=entryThreshold) next=fractions.indexOf(peak)+1;
    }
    if(next!==activePage) {
      const previous=activePage;
      activatePage(next);
      if(next>previous) history.pushState({page:next},'',pageHashes[next-1]);
      else history.replaceState({page:next},'',pageHashes[next-1]);
    }
  }
  fractions.forEach((fraction,i)=>{reveals[i].last=fraction;});
}

function schedulePageReveal() {
  if(!revealFrame) revealFrame=requestAnimationFrame(syncPageWithScroll);
}
window.addEventListener('scroll',schedulePageReveal,{passive:true});
window.addEventListener('resize',schedulePageReveal,{passive:true});
window.addEventListener('scrollend',()=>{
  if(pendingPage && pendingPage===1 && scrollY<=1) activatePage(1);
  pendingPage=undefined;
  schedulePageReveal();
});
reducedPageMotion.addEventListener('change',schedulePageReveal);
schedulePageReveal();

const initialPage = pageHashes.indexOf(location.hash) + 1;
if (initialPage > 1) showPage(initialPage);
else queueAdjacentArtwork(1);

function setBook(open) {
  if (open) {
    loadArtwork(bookModal, 'panel', 'high');
    for (const image of bookModal.querySelectorAll('img[fetchpriority="low"]')) image.fetchPriority = 'high';
  }
  if (open && !memoryBookState.isBookOpen) replayPanelEntrance(bookModal);
  memoryBookState.isBookOpen = open;
  bookFootsteps.classList.toggle('has-started',open);
  if (!open) memoryBookState.selectedScene = null;
  renderMemoryBookState();
}
let bookWasOffscreen = false;
const bookVisibility = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) {
    bookWasOffscreen = memoryBookState.isBookOpen;
    return;
  }
  if (bookWasOffscreen && memoryBookState.isBookOpen) {
    replayPanelEntrance(bookModal);
    bookFootsteps.classList.remove('has-started');
    void getComputedStyle(bookFootsteps.querySelector('image')).animationName;
    bookFootsteps.classList.add('has-started');
  }
  bookWasOffscreen = false;
});
bookVisibility.observe(memoryPage);

function setScenePanel(open, sceneId = '') {
  const previousScene = memoryBookState.selectedScene;
  memoryBookState.selectedScene = open ? sceneId : null;
  if (open && previousScene !== sceneId) replayPanelEntrance(scenePanel);
  renderMemoryBookState();
  if (open) {
    sceneClose.focus({ preventScroll: true });
  } else if (previousScene) {
    bookModal.querySelector(`[data-scene="${previousScene}"]`).focus({ preventScroll: true });
  }
}

function renderMemoryBookState() {
  bookModal.classList.toggle('is-open', memoryBookState.isBookOpen);
  bookModal.setAttribute('aria-hidden', String(!memoryBookState.isBookOpen));
  const hasScene = memoryBookState.selectedScene !== null;
  if (hasScene) {
    for (const detail of sceneDetails) {
      detail.hidden = detail.dataset.story !== memoryBookState.selectedScene;
      if (!detail.hidden) loadArtwork(detail, 'scene');
    }
  }
  scenePanel.classList.toggle('is-open', hasScene);
  scenePanel.inert = !hasScene;
  scenePanel.setAttribute('aria-hidden', String(!hasScene));
  scenePanel.dataset.sceneId = memoryBookState.selectedScene || '';
}

bookTriggers.forEach((trigger) => {
  const prepareBook = () => loadArtwork(bookModal, 'panel', 'low');
  trigger.addEventListener('pointerenter', prepareBook, {once:true});
  trigger.addEventListener('focus', prepareBook, {once:true});
  trigger.addEventListener('click', () => setBook(true));
  trigger.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setBook(true); }
  });
});
bookModal.addEventListener('click', (event) => {
  const target = event.target.closest ? event.target.closest('button') : null;
  if (!target || !bookModal.contains(target)) return;
  if (target.classList.contains('scene-panel-close')) {
    event.preventDefault();
    event.stopImmediatePropagation();
    setScenePanel(false);
    return;
  }
  if (target.classList.contains('book-close')) {
    event.preventDefault();
    event.stopImmediatePropagation();
    setBook(false);
    return;
  }
  if (target.classList.contains('book-scene')) {
    event.preventDefault();
    setScenePanel(true, target.dataset.scene);
  }
});
document.addEventListener('keydown', (event) => {
  if (bookWasOffscreen) return;
  if (event.key === 'Escape' && memoryBookState.selectedScene !== null) {
    event.preventDefault();
    setScenePanel(false);
  } else if (event.key === 'Escape' && memoryBookState.isBookOpen) {
    event.preventDefault();
    setBook(false);
  }
});

if (window.matchMedia('(pointer: fine)').matches) {
  document.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    cursor.style.left = `${event.clientX}px`;
    cursor.style.top = `${event.clientY}px`;
    cursor.classList.add('is-visible');
  });
  const hideCursor = () => cursor.classList.remove('is-visible', 'is-pressed');
  document.addEventListener('pointerleave', hideCursor);
  window.addEventListener('blur', hideCursor);
  document.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') cursor.classList.add('is-pressed');
  });
  document.addEventListener('pointerup', () => cursor.classList.remove('is-pressed'));
  document.addEventListener('pointercancel', () => cursor.classList.remove('is-pressed'));
}
