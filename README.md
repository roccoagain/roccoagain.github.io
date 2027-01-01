# roccoagain.github.io

A plain HTML, CSS and JavaScript site with no build step. To preview it, run
`python3 -m http.server 8765` here and open <http://localhost:8765>.

## Editing projects

Each project is one `<li class="project" id="...">` in `index.html`. Add, remove or
reorder them there; the sidebar list builds itself from their ids and titles.

To put projects under a heading in the sidebar, give each one the same
`data-group="CU Robotics"` and keep them next to each other. Leave it out for a
project that stands alone.

- Inside a project, alternate `<figure>` and `<p class="project-text">` as you like.
- Use `<figure class="shots">` for full-width pictures and videos, and
  `<figure class="frame">` for cut-outs on a tinted panel.
- Always give images and videos their real `width` and `height`. This holds their
  space while they load, so links land in the right place.
- After changing `styles.css`, `main.js` or a picture that keeps its name, raise its
  `?v=` number in `index.html` (or add `?v=2`) so visitors get the new version.
