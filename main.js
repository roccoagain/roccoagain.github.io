// Lists the projects in the sidebar, marks the one being read, scrolls to them,
// and plays the videos.
(function () {
  var projects = Array.prototype.slice.call(document.querySelectorAll('.project'));
  var queued = false;

  // One link per project, made from its id and title. Neighbours with the same
  // data-group are nested under that name, which links to the first of them.
  var tree = document.createElement('ul');
  var group, groupList;
  tree.className = 'tree';

  function add(list, text, id) {
    var li = document.createElement('li');
    var a = document.createElement('a');
    a.textContent = text;
    a.href = '#' + id;
    li.appendChild(a);
    list.appendChild(li);
    return a;
  }

  var links = projects.map(function (project) {
    if (project.dataset.group !== group) {
      group = project.dataset.group;
      if (group) {
        groupList = document.createElement('ul');
        add(tree, group, project.id).parentNode.appendChild(groupList);
      }
    }
    return add(group ? groupList : tree, project.querySelector('.project-name').textContent, project.id);
  });
  document.querySelector('.project-index').appendChild(tree);

  // The current project is the last one whose title has come near the top.
  function mark() {
    queued = false;
    var line = Math.min(200, window.innerHeight / 3);
    var current = 0;
    projects.forEach(function (p, i) { if (p.getBoundingClientRect().top <= line) current = i; });
    links.forEach(function (a, i) {
      if (i === current) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }

  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(mark);
  }

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  mark();

  // Links within the page glide to their target in the same short time, however far
  // it is. The browser then makes the real jump, which sets the exact position.
  var GLIDE = 250; // milliseconds
  var gliding;

  function stop() { cancelAnimationFrame(gliding); }

  function glide(target) {
    var from = window.scrollY;
    var margin = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    var begin;
    stop();
    gliding = requestAnimationFrame(function step(now) {
      begin = begin || now;
      var t = (now - begin) / GLIDE;
      if (t >= 1) {
        location.hash = target.id;
        target.scrollIntoView();
        return;
      }
      var to = window.scrollY + target.getBoundingClientRect().top - margin;
      window.scrollTo(0, from + (to - from) * (1 - Math.pow(1 - t, 3)));
      gliding = requestAnimationFrame(step);
    });
  }

  document.addEventListener('click', function (e) {
    var link = e.target.closest('a[href^="#"]');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    glide(document.querySelector(link.getAttribute('href')));
  });
  // Scrolling by hand takes over straight away.
  window.addEventListener('wheel', stop, { passive: true });
  window.addEventListener('touchstart', stop, { passive: true });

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
