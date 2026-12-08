const video = document.querySelector('#spek-clip');
const control = document.querySelector('.clip-control');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const siteHeader = document.querySelector('.site-header');
const marqueeTrack = document.querySelector('.marquee-track');
const marqueePlay = document.getElementById('marquee-play');
let inView = false;
let manualPlayback;

let marqueeWidth = marqueeTrack.clientWidth;
let marqueeDistance = 0;
let marqueeElapsed = 0;
let lastMarqueeFrame;
let marqueeFrame;
let marqueeRunning = !reducedMotion.matches;

function animateMarquee(now) {
  const elapsed = lastMarqueeFrame === undefined ? 0 : Math.min((now - lastMarqueeFrame) / 1000, .05);
  lastMarqueeFrame = now;
  marqueeElapsed += elapsed;
  const speed = 62 + 240 * marqueeElapsed / (marqueeElapsed + 32);
  if (marqueeWidth > 0) {
    marqueeDistance = (marqueeDistance + speed * elapsed) % marqueeWidth;
    marqueeTrack.style.transform = `translate3d(${marqueeDistance - marqueeWidth}px, 0, 0)`;
  }
  marqueeFrame = requestAnimationFrame(animateMarquee);
}

function syncMarqueeMotion() {
  cancelAnimationFrame(marqueeFrame);
  lastMarqueeFrame = undefined;
  if (marqueeRunning) marqueeFrame = requestAnimationFrame(animateMarquee);
  marqueePlay.classList.toggle('is-playing', marqueeRunning);
  marqueePlay.setAttribute('aria-label', marqueeRunning ? 'Pause moving SPEK title' : 'Resume moving SPEK title');
}

new ResizeObserver(([entry]) => {
  marqueeWidth = entry.contentRect.width;
}).observe(marqueeTrack);
new ResizeObserver(() => {
  document.documentElement.style.setProperty('--header-height', `${siteHeader.offsetHeight}px`);
}).observe(siteHeader);
marqueePlay.hidden = false;
marqueePlay.addEventListener('click', () => {
  marqueeRunning = !marqueeRunning;
  syncMarqueeMotion();
});
reducedMotion.addEventListener('change', () => {
  marqueeRunning = !reducedMotion.matches;
  syncMarqueeMotion();
});
syncMarqueeMotion();

function updateAnimationControl() {
  const isPlaying = !video.paused;
  control.classList.toggle('is-playing', isPlaying);
  control.setAttribute('aria-label', isPlaying ? 'Pause animation' : 'Play animation');
}

function playAnimation() {
  video.play().catch(updateAnimationControl);
}

function syncAnimation() {
  const shouldPlay = inView && (manualPlayback ?? !reducedMotion.matches);
  if (!shouldPlay) video.pause();
  else if (video.paused) playAnimation();
}

control.hidden = false;
control.addEventListener('click', () => {
  manualPlayback = video.paused;
  if (manualPlayback) playAnimation();
  else video.pause();
});

video.addEventListener('play', updateAnimationControl);
video.addEventListener('pause', updateAnimationControl);
reducedMotion.addEventListener('change', () => {
  manualPlayback = undefined;
  syncAnimation();
});

new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting && entry.intersectionRatio >= .3;
  syncAnimation();
}, { threshold: .3 }).observe(video);

for (const toggle of document.querySelectorAll('.bio-toggle[aria-controls^="bio-"]')) {
  const shortBio = toggle.parentElement.querySelector('.bio-short');
  const fullBio = document.getElementById(toggle.getAttribute('aria-controls'));
  const label = toggle.firstElementChild;
  const emailLink = fullBio.querySelector('a[data-contact]');

  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    const wasExpanded = toggle.getAttribute('aria-expanded') === 'true';
    if (shortBio) shortBio.hidden = !wasExpanded;
    fullBio.hidden = wasExpanded;
    toggle.setAttribute('aria-expanded', String(!wasExpanded));
    label.textContent = wasExpanded ? 'More' : 'Less';
    if (emailLink) {
      const email = wasExpanded ? '' : atob(emailLink.dataset.contact);
      emailLink.textContent = email;
      if (email) emailLink.href = `mailto:${email}`;
      else emailLink.removeAttribute('href');
    }
  });
}

const footerEmail = document.querySelector('#contact button[data-contact]');
footerEmail.addEventListener('click', () => {
  window.location.href = `mailto:${atob(footerEmail.dataset.contact)}`;
});
footerEmail.hidden = false;

const research = document.getElementById('research');
const researchOverview = document.getElementById('research-overview');
for (const button of researchOverview.querySelectorAll('.topic-toggle')) {
  const article = document.getElementById(button.getAttribute('aria-controls'));
  const heading = article.querySelector('h3');
  button.hidden = false;
  button.addEventListener('click', () => {
    researchOverview.hidden = true;
    article.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    heading.focus({ preventScroll: true });
    research.scrollIntoView({ block: 'start' });
  });
  article.querySelector('.topic-back').addEventListener('click', () => {
    article.querySelector('.research-video')?.pause();
    article.hidden = true;
    researchOverview.hidden = false;
    button.setAttribute('aria-expanded', 'false');
    button.focus();
  });
}

const portraitDialog = document.getElementById('portrait-dialog');
for (const thumbnail of document.querySelectorAll('[data-portrait]')) {
  thumbnail.addEventListener('click', () => {
    const enlarged = document.createElement('div');
    enlarged.className = thumbnail.className.replace('portrait-button', 'enlarged-portrait');
    enlarged.append(thumbnail.querySelector('img').cloneNode());
    document.getElementById('portrait-large').replaceChildren(enlarged);
    document.getElementById('portrait-name').textContent = thumbnail.dataset.portrait;
    const accent = getComputedStyle(thumbnail).getPropertyValue('--group-accent');
    portraitDialog.style.setProperty('--group-accent', accent);
    portraitDialog.showModal();
  });
}

const originalSong = document.getElementById('insomnix');
const stretchedSong = document.getElementById('insomnix-paulstretch');
const researchVideo = document.getElementById('social-transmission-video');
const songPlay = document.getElementById('song-play');
const songButtons = document.querySelectorAll('[data-song-mode]');
const songModes = {
  original: { audio: originalSong, rate: 1, scale: 1 },
  smurf: { audio: originalSong, rate: 1.38, scale: 1 },
  ent: { audio: originalSong, rate: 1 / 1.38, scale: 1 },
  paulstretch: { audio: stretchedSong, rate: 1, scale: 3 },
};
let activeMode = songModes.original;
let needsPlaybackGesture = false;
let playRequest = 0;

function updateSongControl() {
  const playing = !activeMode.audio.paused;
  songPlay.classList.toggle('is-playing', playing);
  songPlay.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
}

function startSong() {
  researchVideo.pause();
  const request = ++playRequest;
  activeMode.audio.play().then(
    () => {
      if (request !== playRequest) return;
      needsPlaybackGesture = false;
      songPlay.removeAttribute('title');
    },
    error => {
      if (request !== playRequest) return;
      needsPlaybackGesture = error.name === 'NotAllowedError';
      if (needsPlaybackGesture) songPlay.title = 'Play music';
      updateSongControl();
    },
  );
}

function pauseSong() {
  playRequest += 1;
  needsPlaybackGesture = false;
  originalSong.autoplay = false;
  activeMode.audio.pause();
}

for (const audio of [originalSong, stretchedSong]) {
  audio.controls = false;
  audio.volume = .5;
  audio.addEventListener('play', updateSongControl);
  audio.addEventListener('pause', updateSongControl);
}
document.querySelector('.song-controls').hidden = false;
songPlay.addEventListener('click', () => {
  if (activeMode.audio.paused) startSong();
  else pauseSong();
});
researchVideo.addEventListener('play', pauseSong);

for (const button of songButtons) {
  button.addEventListener('click', () => {
    const nextMode = songModes[button.dataset.songMode];
    if (nextMode === activeMode) {
      if (needsPlaybackGesture) startSong();
      return;
    }

    const previousSong = activeMode.audio;
    const nextSong = nextMode.audio;
    const wasPlaying = !previousSong.paused || needsPlaybackGesture;
    if (nextSong !== previousSong) {
      const position = previousSong.currentTime / activeMode.scale * nextMode.scale;
      const end = Number.isFinite(nextSong.duration) ? Math.max(0, nextSong.duration - .01) : Infinity;
      originalSong.autoplay = false;
      previousSong.pause();
      // Set the destination time before play, including when metadata is still loading.
      nextSong.currentTime = Math.min(position, end);
    }

    activeMode = nextMode;
    nextSong.defaultPlaybackRate = nextMode.rate;
    nextSong.playbackRate = nextMode.rate;
    nextSong.preservesPitch = nextMode.rate === 1;
    songPlay.setAttribute('aria-controls', nextSong.id);
    updateSongControl();
    for (const modeButton of songButtons) {
      modeButton.setAttribute('aria-pressed', String(modeButton === button));
    }
    if (wasPlaying) startSong();
  });
}

function startSongAfterInteraction(event) {
  if (needsPlaybackGesture && !event.target.closest('.song-player, .research-video')) startSong();
}

document.addEventListener('click', startSongAfterInteraction);
document.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') startSongAfterInteraction(event);
});
startSong();
