(() => {
  // Set data-video-src (MP4), data-video-webm, and data-video-poster on #quote-walkthrough.
  // Until those files exist, mount() plays the step-through phone screens.
  // The real video stays paused on its poster so a click plays it with sound.
  function mount(root, props = {}) {
    if (!root) return { mode: 'missing' };
    const videoSrc = props.videoSrc || root.dataset.videoSrc || '';
    const videoWebm = props.videoWebm || root.dataset.videoWebm || '';
    const poster = props.poster || root.dataset.videoPoster || '';
    const video = root.querySelector('.walkthrough-video');
    const stage = root.querySelector('[data-walkthrough-stage]');
    if (video && (videoSrc || videoWebm || video.querySelector('source'))) {
      if (stage) stage.hidden = true;
      const scenes = root.querySelector('.walkthrough-scenes');
      if (scenes) scenes.hidden = true;
      video.hidden = false;
      video.controls = true;
      video.playsInline = true;
      video.muted = false;
      if (poster) video.poster = poster;
      if (!video.querySelector('source')) {
        video.replaceChildren();
        if (videoWebm) video.append(Object.assign(document.createElement('source'), { src: videoWebm, type: 'video/webm' }));
        if (videoSrc) video.append(Object.assign(document.createElement('source'), { src: videoSrc, type: 'video/mp4' }));
      }
      return { mode: 'video', videoSrc, videoWebm };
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
