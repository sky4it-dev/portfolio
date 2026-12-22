# Personal portfolio

Portfolio of Sanjay Kumar, senior WordPress developer.

Live site: https://sky4it-dev.github.io/portfolio/

Plain HTML, CSS and JavaScript with no build step. The 3D uses three.js, kept in `vendor/`.

* `index.html`: page text, experience, skills and contact details
* `projects.js`: the project list, with notes on adding one
* `main.js`: project viewer, side scrollers and buttons
* `scene.js`: the 3D scenes. Add a new job's start year and length to `jobs` here too
* `style.css`: colours are set at the top
* `images/`: full-page screenshots, with smaller copies in `card/` and `rail/`

To run it locally, use a small web server (for example `npx serve`), because browsers block modules opened straight from disk.
