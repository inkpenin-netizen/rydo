import { ApiError } from '../../lib/errors.js';

export function captainNotifications(store, captain) {
  return (store.data.notifications ?? []).filter(({ captainId }) => captainId === captain.id);
}

function unread(item) {
  return !item.readAt && item.read !== true && item.isRead !== true;
}

export function unreadCount(store, captain) {
  return captainNotifications(store, captain).filter(unread).length;
}

export function markNotificationsRead(store, captain, id) {
  const own = captainNotifications(store, captain);
  if (id !== undefined && !own.some((item) => item.id === id)) {
    throw new ApiError(404, 'Notification not found');
  }
  const targets = new Set(own.filter((item) => unread(item) && (id === undefined || item.id === id)));
  if (targets.size) {
    const previous = store.data.notifications;
    const readAt = new Date().toISOString();
    try {
      store.update((data) => {
        data.notifications = previous.map((item) =>
          targets.has(item) ? { ...item, readAt, read: true, isRead: true } : item);
      });
    } catch (error) {
      store.data.notifications = previous;
      throw error;
    }
  }
  return { unreadCount: unreadCount(store, captain), notifications: captainNotifications(store, captain) };
}
