// The project index. On wide screens it is a list with the chosen project beside
// it, picked by pointing, focusing or clicking. On narrow ones each project opens
// under its own name. Without JavaScript every project is simply shown.
(function () {
  var HOVER_DELAY = 90; // so crossing the list on the way to a panel doesn't switch it

  var list = document.querySelector('.projects');
  var projects = Array.prototype.slice.call(list.querySelectorAll('.project'));
  var wide = window.matchMedia('(min-width: 960px)');
  var timer;

  function button(project) { return project.querySelector('button'); }

  function setOpen(project, open) {
    project.classList.toggle('is-open', open);
    button(project).setAttribute('aria-expanded', String(open));
  }

  function select(project) {
    clearTimeout(timer);
    projects.forEach(function (p) { setOpen(p, p === project); });
  }

  projects.forEach(function (project) {
    var b = button(project);

    b.addEventListener('click', function () {
      if (wide.matches) return select(project);
      // Closing a project above moves the page, so hold the tapped name still.
      var top = b.getBoundingClientRect().top;
      select(project.classList.contains('is-open') ? null : project);
      window.scrollBy({ top: b.getBoundingClientRect().top - top, behavior: 'instant' });
    });

    b.addEventListener('pointerenter', function (e) {
      if (!wide.matches || e.pointerType !== 'mouse') return;
      clearTimeout(timer);
      timer = setTimeout(select, HOVER_DELAY, project);
    });
    b.addEventListener('pointerleave', function () { clearTimeout(timer); });

    b.addEventListener('focus', function () {
      if (wide.matches && b.matches(':focus-visible')) select(project);
    });
  });

  // The wide layout always shows one project.
  wide.addEventListener('change', function () {
    if (wide.matches && !list.querySelector('.is-open')) select(projects[0]);
  });

  // Pictures in closed projects wait to load. Fetch the small ones once the list is
  // in use, and leave the two big animations until their project is opened.
  list.addEventListener('pointerenter', function () {
    list.querySelectorAll('img[loading="lazy"]').forEach(function (img) {
      if (!img.parentNode.querySelector('source[type="image/avif"]')) img.loading = 'eager';
    });
  }, { once: true });

  // Videos play by themselves, like the other moving pictures, but only while on
  // screen. They keep their controls if the visitor prefers reduced motion or the
  // browser won't start them.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var watcher = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var video = entry.target;
      if (!entry.isIntersecting) return video.pause();
      video.play().then(function () { video.controls = false; }, function (error) {
        if (error.name !== 'AbortError') video.controls = true;
      });
    });
  });
  document.querySelectorAll('.projects video').forEach(function (video) {
    video.controls = false;
    watcher.observe(video);
  });
})();
