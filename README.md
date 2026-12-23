# Personal portfolio

Portfolio of Sanjay Kumar, WordPress developer.

Live site: https://sky4it-dev.github.io/portfolio/

Plain HTML, CSS and JavaScript with no build step. The 3D uses three.js, kept in `vendor/`.

* `index.html`: page text, experience, questions and contact
* `projects.js`: the project list, with notes on adding one
* `main.js`: services, tools and page behaviour. The service and tool text is at the top
* `bubbles.js`: the technology bubbles at the top of the page
* `scene.js`: the 3D object that follows the page, the bubbles, the case studies and the stars
* `style.css`: colours are set at the top
* `images/`: full-page screenshots, with crops in `thumb/` (every site) and `plate/` (current sites, used in 3D)

To run it locally, use a small web server (for example `npx serve`), because browsers block modules opened straight from disk.
