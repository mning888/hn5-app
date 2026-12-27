// 河内5分彩 PWA service worker
// 外壳缓存优先（秒开、离线可用），data.js 永远网络优先（拿最新开奖），失败才回退缓存。
const SHELL_CACHE = 'hn5-shell-v6';
const SHELL = ['./', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL_CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== SHELL_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // index.html：网络优先，保证页面逻辑及时更新，失败回退缓存
  if (url.pathname === '/' || url.pathname.endsWith('/index.html')) {
    e.respondWith(
      fetch(req, { cache: 'no-store' }).then(resp => {
        if (resp && resp.ok) {
          const copy = resp.clone();
          caches.open(SHELL_CACHE).then(c => c.put('./index.html', copy));
        }
        return resp;
      }).catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // data.js：网络优先，成功就顺手更新缓存
  if (url.pathname.endsWith('/data.js')) {
    e.respondWith(
      fetch(req, { cache: 'no-store' }).then(resp => {
        if (resp && resp.ok) {
          const copy = resp.clone();
          caches.open(SHELL_CACHE).then(c => c.put('./data.js', copy));
        }
        return resp;
      }).catch(() => caches.match('./data.js'))
    );
    return;
  }

  // 其他同源资源：缓存优先，后台刷新
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      const net = fetch(req).then(resp => {
        if (resp && resp.ok) caches.open(SHELL_CACHE).then(c => c.put(req, resp.clone()));
        return resp;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
