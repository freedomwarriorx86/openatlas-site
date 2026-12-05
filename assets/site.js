// Hero logo: the ring draws itself and the planet makes one orbit on load (SVG SMIL).
// People who prefer reduced motion get the finished logo straight away.
// Clicking the logo sends the planet around once more.
(function () {
  var mark = document.querySelector("[data-orbit]");
  if (!mark) return;
  var svg = mark.querySelector("svg");
  var trip = svg.querySelector("#planet-trip");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  if (reduce.matches && svg.setCurrentTime) {
    svg.setCurrentTime(10);
    svg.pauseAnimations();
  }

  mark.addEventListener("click", function () {
    if (reduce.matches || !trip || !trip.beginElement) return;
    trip.beginElement();
  });
})();
