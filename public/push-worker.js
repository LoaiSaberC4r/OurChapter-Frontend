// No fetch handler or cache. A lock screen never shows private event content.
self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('OurChapter', { tag: 'ourchapter', renotify: true }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/app/notifications'));
});
