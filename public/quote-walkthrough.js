(() => {
  // Future video: set data-video-src on #quote-walkthrough, or pass { videoSrc: '/walkthrough.mp4' }.
  // Until that file exists, mount() plays the step-through phone screens.
  function mount(root, props = {}) {
    if (!root) return { mode: 'missing' };
    const videoSrc = props.videoSrc || root.dataset.videoSrc || '';
    const video = root.querySelector('.walkthrough-video');
    const stage = root.querySelector('[data-walkthrough-stage]');
    if (video && videoSrc) {
      if (stage) stage.hidden = true;
      video.hidden = false;
      video.src = videoSrc;
      video.play?.().catch(() => {});
      return { mode: 'video', videoSrc };
    }
    const screens = [...root.querySelectorAll('.phone-walk-screen')];
    const captions = [...root.querySelectorAll('.walkthrough-scenes span')];
    if (!screens.length) return { mode: 'empty' };
    let index = 0;
    let timer = 0;
    const show = next => {
      index = (next + screens.length) % screens.length;
      screens.forEach((screen, screenIndex) => screen.classList.toggle('is-on', screenIndex === index));
      captions.forEach((caption, captionIndex) => caption.classList.toggle('is-on', captionIndex === index));
    };
    show(0);
    timer = window.setInterval(() => show(index + 1), 2800);
    root.querySelectorAll('.phone-walk-screen, .walkthrough-scenes span').forEach((node, nodeIndex) => {
      node.addEventListener('click', () => show(nodeIndex % screens.length));
    });
    return { mode: 'steps', stop() { window.clearInterval(timer); } };
  }
  window.QuoteWalkthrough = { mount };
})();
