// ===========================================================
// SERVICE WORKER — IronTracker
// Permet l'utilisation hors ligne en mettant en cache
// tous les fichiers nécessaires à l'app
// ===========================================================

var CACHE_NOM = 'irontracker-v1';

// Fichiers à mettre en cache
var FICHIERS_A_CACHER = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './OrbitControls.js',
  './manifest.json',
  // Bibliothèques externes (CDN)
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js',
  'https://unpkg.com/three@0.149.0/build/three.min.js'
];

// Installation : on télécharge tous les fichiers
self.addEventListener('install', function(event) {
  console.log('[SW] Installation...');
  event.waitUntil(
    caches.open(CACHE_NOM).then(function(cache) {
      console.log('[SW] Mise en cache des fichiers');
      return cache.addAll(FICHIERS_A_CACHER);
    })
  );
  self.skipWaiting();
});

// Activation : on supprime les vieux caches d'anciennes versions
self.addEventListener('activate', function(event) {
  console.log('[SW] Activation');
  event.waitUntil(
    caches.keys().then(function(cles) {
      return Promise.all(
        cles.filter(function(cle) {
          return cle !== CACHE_NOM;
        }).map(function(cle) {
          console.log('[SW] Suppression ancien cache :', cle);
          return caches.delete(cle);
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch : on sert depuis le cache, fallback sur le réseau
self.addEventListener('fetch', function(event) {
  // On ignore les requêtes non-GET (POST, etc.)
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then(function(reponseCache) {
      // Si trouvé en cache, on le retourne direct
      if (reponseCache) return reponseCache;

      // Sinon, on va sur le réseau et on met en cache au passage
      return fetch(event.request).then(function(reponseReseau) {
        // On ne met en cache que les réponses valides
        if (!reponseReseau || reponseReseau.status !== 200) {
          return reponseReseau;
        }

        var copie = reponseReseau.clone();
        caches.open(CACHE_NOM).then(function(cache) {
          cache.put(event.request, copie);
        });

        return reponseReseau;
      }).catch(function() {
        // Pas de réseau et pas en cache → retourne au moins la page d'accueil
        return caches.match('./index.html');
      });
    })
  );
});
