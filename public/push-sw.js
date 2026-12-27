self.addEventListener('push', (event) => {
  event.waitUntil(self.registration.showNotification(event.data?.text() || 'Notifications'));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/dashboard'));
});
