self.addEventListener('message', (event) => {
  if (event.data?.type !== 'PULSE_NOTIFICATION') return;
  event.waitUntil(
    self.registration.showNotification(event.data.title || 'Pulse', {
      body: event.data.body || 'Um alerta foi disparado.',
      tag: 'pulse-alert',
      data: { url: '/alerts' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow(event.notification.data?.url || '/alerts'));
});
