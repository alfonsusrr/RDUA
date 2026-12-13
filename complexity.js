export function createComplexity(map) {
  const visible = new Set();
  const preference = matchMedia('(prefers-reduced-motion: reduce)');

  function update() {
    for (const video of map.querySelectorAll('video')) {
      if (!preference.matches && visible.has(video) && !document.hidden) video.play().catch(() => {});
      else video.pause();
    }
  }

  const watcher = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio >= .25) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    update();
  }, { threshold: .25 });

  for (const video of map.querySelectorAll('video')) watcher.observe(video);
  preference.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  update();
}
