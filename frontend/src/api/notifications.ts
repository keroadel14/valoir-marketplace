import { api } from './client'

/** Mirrors Valoir.Application.Catalog.NotificationDto / NotificationListResult. */
export interface NotificationItem {
  id: string
  type: string
  title: string
  message: string
  linkUrl?: string | null
  isRead: boolean
  createdAt: string
}
export interface NotificationList {
  items: NotificationItem[]
  unreadCount: number
  page: number
  pageSize: number
  totalCount: number
}

export const buyerExtraApi = {
  notifications: (page = 1, pageSize = 30) =>
    api.get<NotificationList>('/buyer/notifications', { params: { page, pageSize } }).then((r) => r.data),
  markRead: (id: string) => api.post(`/buyer/notifications/${id}/read`),
  markAllRead: () => api.post('/buyer/notifications/read-all'),
}
