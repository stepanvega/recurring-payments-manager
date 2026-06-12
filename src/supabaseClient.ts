import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

if (!url || !anonKey) {
  throw new Error('Missing Supabase env variables. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local')
}

export type Database = {
  public: {
    Tables: {
      payment_types: {
        Row: {
          id: string
          slug: string
          label: string
          sort_order: number
        }
        Insert: {
          id?: string
          slug: string
          label: string
          sort_order?: number
        }
        Update: {
          id?: string
          slug?: string
          label?: string
          sort_order?: number
        }
      }
      payment_intervals: {
        Row: {
          id: string
          slug: string
          label: string
        }
        Insert: {
          id?: string
          slug: string
          label: string
        }
        Update: {
          id?: string
          slug?: string
          label?: string
        }
      }
      profiles: {
        Row: {
          id: string
          full_name: string | null
          email: string | null
          role: string | null
        }
        Insert: {
          id: string
          full_name?: string | null
          email?: string | null
          role?: string | null
        }
        Update: {
          id?: string
          full_name?: string | null
          email?: string | null
          role?: string | null
        }
      }
      users: {
        Row: {
          id: string
          email: string | null
        }
        Insert: {
          id: string
          email?: string | null
        }
        Update: {
          id?: string
          email?: string | null
        }
      }
      clients: {
        Row: {
          id: string
          company_name: string
          user_id: string
        }
        Insert: {
          id?: string
          company_name: string
          user_id: string
        }
        Update: {
          id?: string
          company_name?: string
          user_id?: string
        }
      }
      payments: {
        Row: {
          id: string
          amount: number
          description: string | null
          is_active: boolean
          valid_from: string
          type_id: string
          interval_id: string
          amount_interval_id: string
          client_id: string
          billing_id: string | null
          user_id: string
        }
        Insert: {
          id?: string
          amount: number
          description?: string | null
          is_active?: boolean
          valid_from: string
          type_id: string
          interval_id: string
          amount_interval_id: string
          client_id: string
          billing_id?: string | null
          user_id: string
        }
        Update: {
          id?: string
          amount?: number
          description?: string | null
          is_active?: boolean
          valid_from?: string
          type_id?: string
          interval_id?: string
          amount_interval_id?: string
          client_id?: string
          billing_id?: string | null
          user_id?: string
        }
      }
      billings: {
        Row: {
          id: string
          client_id: string
          user_id: string
          title: string | null
          billing_date: string
          status: 'planned' | 'invoiced' | 'paid'
          created_at: string
        }
        Insert: {
          id?: string
          client_id: string
          user_id: string
          title?: string | null
          billing_date: string
          status?: 'planned' | 'invoiced' | 'paid'
          created_at?: string
        }
        Update: {
          id?: string
          client_id?: string
          user_id?: string
          title?: string | null
          billing_date?: string
          status?: 'planned' | 'invoiced' | 'paid'
          created_at?: string
        }
      }
      billing_items: {
        Row: {
          id: string
          billing_id: string
          payment_id: string
          amount_at_time: number
        }
        Insert: {
          id?: string
          billing_id: string
          payment_id: string
          amount_at_time: number
        }
        Update: {
          id?: string
          billing_id?: string
          payment_id?: string
          amount_at_time?: number
        }
      }
    }
  }
}

export const supabase = createClient<Database>(url, anonKey)

