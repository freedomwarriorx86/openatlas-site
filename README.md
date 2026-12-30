# OpenAtlas website

The website for **OpenAtlas**, a home for free, open-source tools, founded in 2026 by Ali Deniz Kızgut, a high school student.

- `index.html`: the OpenAtlas suite home page and project timeline
- `about/index.html`: the full OpenAtlas story and timeline
- `join/index.html`: how to help, with links to the starter tasks in each repository
- `planetview/index.html`: the PlanetView project page (slogan: “Watch the sky blink”), with the one-minute video
- `linux/index.html`: the OpenAtlas Linux project page (editions, toolkits, the software-freedom choice, status)
- `lab/index.html`: the Lab overview with direct links to Tonight’s Sky, Orbit Lab, Logbook, and Meteor Counter
- `assets/vision.css`: the suite pages’ jet-black and neon look. Pale panels redefine the colour variables, so new content in them stays readable
- `assets/site.css`: the same look for the Lab tools
- `lab/tonight/`: **Tonight's Sky**, which planets are up tonight. `sky.js` is a dependency-free
  ephemeris (JPL approximate elements + truncated Meeus Moon), checked against JPL Horizons
  to within 0.1°. Test it with Node: `node -e 'console.log(require("./lab/tonight/sky.js").position("Mars", new Date()))'`
- `lab/orbits/`: **Orbit Lab**, a gravity sandbox with a live Kepler's-third-law table.
  `?scene=solar|comet|binary|figure8&t=<seconds>` opens a scene already running
- `lab/tracker/`: **Logbook**, a project tracker and work log. Projects are planets and their orbit is
  their status. Data stays in the browser's localStorage, with JSON backup/import and Markdown export
  Optional sign-in and sync (`sync.js`) uses Supabase: run `schema.sql`, then fill in `sync-config.js`.
  While that file is empty, sign-in is hidden
- `lab/meteor-counter/`: **Meteor Counter**, an offline-friendly observing session counter with fireball marks, local session history, keyboard shortcuts, and CSV export
- `assets/`: stylesheet, the logo script and the favicon
- `media/`: the video, its poster and app screenshots

It's plain HTML and CSS with no build step. To preview locally:

```bash
python3 -m http.server 8080   # then open http://localhost:8080
```

To publish on GitHub Pages, push this folder to a repository and turn on
Settings → Pages → "Deploy from a branch" (`main`, root). `.nojekyll` is included.

Fonts: Unbounded and Atkinson Hyperlegible Next, from Google Fonts.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).
