export type Role = 'superadmin' | 'user'

export type AuthUser = {
  id: string
  name: string
  email: string
  pendingEmail?: string | null
  role: Role
}

