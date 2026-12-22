/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "b7a912b165071c4846d34b095dda02be"
  }, {
    "url": "pwa-512x512.png",
    "revision": "1e7a350752a72e66ce673a463d9ab7e6"
  }, {
    "url": "pwa-192x192.png",
    "revision": "48cec868508c534f99991f1e565d8500"
  }, {
    "url": "index.html",
    "revision": "3ce763103183069a81627f2374f8bfb5"
  }, {
    "url": "icon.svg",
    "revision": "132495a5c846a2444ec00b3b94b27cc5"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "66aa24d94cdf86842619a46b40536b11"
  }, {
    "url": "assets/index-CIxMvPC0.js",
    "revision": null
  }, {
    "url": "assets/index-CDrCrO0R.css",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261221-154623_6f313f24.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261221-154620_d74bf8b7.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261221-154601_96951220.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261221-154558_a2350288.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261221-154553_fcc179e8.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "66aa24d94cdf86842619a46b40536b11"
  }, {
    "url": "icon.svg",
    "revision": "132495a5c846a2444ec00b3b94b27cc5"
  }, {
    "url": "pwa-192x192.png",
    "revision": "48cec868508c534f99991f1e565d8500"
  }, {
    "url": "pwa-512x512.png",
    "revision": "1e7a350752a72e66ce673a463d9ab7e6"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "b7a912b165071c4846d34b095dda02be"
  }, {
    "url": "manifest.webmanifest",
    "revision": "fe1ae830619f5d24d3e7662daa849151"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
