(() => {
  const region = document.getElementById('talisman-film');
  const video = region.querySelector('video');
  const play = region.querySelector('[data-film-play]');
  const sound = region.querySelector('[data-film-sound]');
  let started = false;
  let musicVolume;
  let fadeFrame;

  function syncMusic() {
    const music = document.querySelector('audio[data-background-music], audio[loop]');
    if (!music) return;
    const duck = !video.muted && !video.paused && !video.ended;
    if (duck) musicVolume ??= music.volume;
    if (musicVolume === undefined) return;
    cancelAnimationFrame(fadeFrame);
    const from = music.volume;
    const to = musicVolume * (duck ? .28 : 1);
    const began = performance.now();
    function fade(now) {
      const progress = Math.min(1, (now - began) / 520);
      music.volume = from + (to - from) * progress;
      if (progress < 1) fadeFrame = requestAnimationFrame(fade);
      else if (!duck) musicVolume = undefined;
    }
    fadeFrame = requestAnimationFrame(fade);
  }

  function syncControls() {
    const playing = !video.paused && !video.ended;
    play.textContent = playing ? 'Ⅱ' : '▶';
    play.setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
    sound.setAttribute('aria-label', video.muted ? 'Unmute video' : 'Mute video');
    sound.setAttribute('aria-pressed', String(!video.muted));
    syncMusic();
  }

  function playVideo() {
    if (video.ended) video.currentTime = 0;
    video.play().catch(syncControls);
  }

  play.addEventListener('click', () => {
    started = true;
    if (video.paused || video.ended) playVideo();
    else video.pause();
  });
  sound.addEventListener('click', () => { video.muted = !video.muted; });
  for (const event of ['play', 'pause', 'ended', 'volumechange']) {
    video.addEventListener(event, syncControls);
  }

  video.addEventListener('ended', () => {
    if (started) region.classList.add('has-ended');
  });
  video.addEventListener('play', () => region.classList.remove('has-ended'));

  const filmPreload = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    video.preload = 'metadata';
    filmPreload.disconnect();
  }, { rootMargin: '360px 0px' });
  filmPreload.observe(region);

  new IntersectionObserver(([entry]) => {
    const visible = entry.intersectionRect.height;
    if (entry.intersectionRatio < .01 || document.hidden) {
      region.classList.remove('is-visible', 'has-ended');
      video.pause();
      video.muted = true;
      started = false;
      return;
    }
    const height = Math.min(entry.boundingClientRect.height, entry.rootBounds.height);
    if (visible >= .2 * height) region.classList.add('is-visible');
    if (visible >= .55 * height && !started) {
      started = true;
      video.currentTime = 0;
      playVideo();
    }
  }, { threshold: [0, .01, .2, .55, .8, 1] }).observe(region);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) video.pause();
  });
})();
