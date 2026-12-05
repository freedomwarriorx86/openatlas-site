# OpenAtlas website

The website for **OpenAtlas**, a home for free, open-source tools, founded in 2026 by a group of high school students.

- `index.html`: the OpenAtlas home page (projects, the story, what "open" means)
- `planetview/index.html`: the PlanetView project page, with the one-minute video
- `assets/`: stylesheet, the logo script and the favicon
- `media/`: the video, its poster and app screenshots

It's plain HTML and CSS with no build step. To preview locally:

```bash
python3 -m http.server 8080   # then open http://localhost:8080
```

To publish on GitHub Pages, push this folder to a repository and turn on
Settings → Pages → "Deploy from a branch" (`main`, root). `.nojekyll` is included.

Fonts: Unbounded and Atkinson Hyperlegible Next, from Google Fonts.
