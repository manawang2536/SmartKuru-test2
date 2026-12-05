// ==========================================================================
// sw.js - SmartKuru Service Worker (PWA & Offline Application Shell)
// ==========================================================================

const CACHE_NAME = 'smartkuru-v5.22';

const STATIC_SHELL_FILES = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon.svg',
  './icons/garuda.svg',
  './components/modal.html',
  './components/public-login.html',
  './components/sidebar.html',
  './views/dashboard.html',
  './views/profile.html',
  './views/asset-management.html',
  './views/transfer-history.html',
  './views/generic-management.html',
  './views/asset-inspection.html',
  './views/borrow-return.html',
  './views/maintenance-pm.html',
  './views/disposal-report.html',
  './views/notification-guide.html',
  './views/print-annual-inspection.html',
  './views/print-asset-ledger.html',
  './views/print-borrow-slip.html',
  './views/print-disposal-report.html',
  './views/print-room-inventory.html',
  './views/print-work-order.html',
  './views/depreciation.html',
  './views/qr-code-print.html',
  './views/reports.html',
  './views/audit-logs.html',
  './views/settings.html',
  './js/config.js',
  './js/utils.js',
  './js/menu.js',
  './js/api.js',
  './js/ui.js',
  './js/scanner.js',
  './js/loader.js',
  './js/views/dashboard.js',
  './js/views/profile.js',
  './js/views/asset-management.js',
  './js/views/generic-management.js',
  './js/views/asset-inspection.js',
  './js/views/borrow-return.js',
  './js/views/disposal-report.js',
  './js/views/depreciation.js',
  './js/views/qr-code-print.js',
  './js/views/reports.js',
  './js/views/audit-logs.js',
  './js/views/settings.js'
];

// 1. Install Event: Cache Core App Shell
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_SHELL_FILES).catch((err) => {
        console.warn('SW Precache error:', err);
      });
    })
  );
});

// 2. Activate Event: Clear Old Caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name !== CACHE_NAME) {
            return caches.delete(name);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// 3. Fetch Event: Network-First for API / Google Apps Script, Stale-While-Revalidate for Assets
self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url);

  // ข้ามการแคชสำหรับ Google Apps Script API หรือการส่งคำขอแบบ POST
  if (event.request.method !== 'GET' || requestUrl.hostname.includes('script.google.com')) {
    return;
  }

  // ใช้กลยุทธ์ Network First สำหรับการเปิดหน้าเว็บหลัก และ Fallback ไปที่ Cache เมื่อออฟไลน์
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Stale-While-Revalidate สำหรับไฟล์ภายในระบบ
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      }).catch((err) => {
        // หากเน็ตหลุด ให้ใช้ Cached Response
        return cachedResponse;
      });

      return cachedResponse || fetchPromise;
    })
  );
});