import { api } from './client'

export interface FollowedBoutique {
  boutiqueId: string
  storeName: string
  slug: string
}

export const followsApi = {
  list: () => api.get<FollowedBoutique[]>('/buyer/follows').then((r) => r.data),
  follow: (boutiqueId: string) => api.post(`/buyer/follows/${boutiqueId}`),
  unfollow: (boutiqueId: string) => api.delete(`/buyer/follows/${boutiqueId}`),
}
