"use strict";
var CACHE = "openatlas-meteor-counter-v4";
var FILES = [
  "./",
  "./index.html",
  "./counter.css",
  "./counter.js",
  "../../assets/site.css",
  "../../assets/favicon.svg",
  "../../assets/stars.js",
  "../../assets/atlas-plates.js"
];
self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) { return cache.addAll(FILES.map(function (file) { return new Request(file, { cache: "reload" }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) { return key.indexOf("openatlas-meteor-counter-") === 0 && key !== CACHE; }).map(function (key) { return caches.delete(key); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  // Answer from the cache at once (no signal in the field), and refresh it for the next visit.
  event.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(request, { ignoreSearch: true }).then(function (cached) {
      var fresh = fetch(request, { cache: "no-cache" }).then(function (response) {
        if (cached && response.ok) return cache.put(request, response.clone()).then(function () { return response; });
        return response;
      });
      if (!cached) return fresh;
      event.waitUntil(fresh.catch(function () {}));
      return cached;
    });
  }));
});
