import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

if (!url || !anonKey) {
  throw new Error('Missing Supabase env variables. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local')
}

type TableDef<Row, Insert, Update> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

export type Database = {
  public: {
    Tables: {
      billing_item_types: TableDef<
        { id: string; slug: string; label: string; sort_order: number },
        { id?: string; slug: string; label: string; sort_order?: number },
        { id?: string; slug?: string; label?: string; sort_order?: number }
      >
      client_billing_cycles: TableDef<
        { id: string; slug: string; label: string },
        { id?: string; slug: string; label: string },
        { id?: string; slug?: string; label?: string }
      >
      amount_intervals: TableDef<
        { id: string; slug: string; label: string },
        { id?: string; slug: string; label: string },
        { id?: string; slug?: string; label?: string }
      >
      profiles: TableDef<
        { id: string; full_name: string | null; email: string | null; role: string | null },
        { id: string; full_name?: string | null; email?: string | null; role?: string | null },
        { id?: string; full_name?: string | null; email?: string | null; role?: string | null }
      >
      profile_settings: TableDef<
        { user_id: string; key: string; value: unknown; updated_at: string },
        { user_id: string; key: string; value?: unknown; updated_at?: string },
        { user_id?: string; key?: string; value?: unknown; updated_at?: string }
      >
      users: TableDef<
        { id: string; email: string | null },
        { id: string; email?: string | null },
        { id?: string; email?: string | null }
      >
      clients: TableDef<
        { id: string; company_name: string; client_billing_cycle: string; user_id: string },
        { id?: string; company_name: string; client_billing_cycle: string; user_id: string },
        { id?: string; company_name?: string; client_billing_cycle?: string; user_id?: string }
      >
      billing_items: TableDef<
        {
          id: string
          amount: number
          description: string | null
          is_active: boolean
          valid_from: string
          valid_to: string | null
          billing_item_type_id: string
          amount_interval_id: string
          billing_item_period_id: string
          client_id: string
          user_id: string
        },
        {
          id?: string
          amount: number
          description?: string | null
          is_active?: boolean
          valid_from: string
          valid_to: string | null
          billing_item_type_id: string
          amount_interval_id: string
          billing_item_period_id: string
          client_id: string
          user_id: string
        },
        {
          id?: string
          amount?: number
          description?: string | null
          is_active?: boolean
          valid_from?: string
          valid_to?: string | null
          billing_item_type_id?: string
          amount_interval_id?: string
          billing_item_period_id?: string
          client_id?: string
          user_id?: string
        }
      >
      client_billing_cycle_history: TableDef<
        {
          id: string
          client_id: string
          client_billing_cycle: string
          effective_from: string
          created_at: string
        },
        {
          id?: string
          client_id: string
          client_billing_cycle: string
          effective_from: string
          created_at?: string
        },
        {
          id?: string
          client_id?: string
          client_billing_cycle?: string
          effective_from?: string
          created_at?: string
        }
      >
      billings: TableDef<
        {
          id: string
          client_id: string
          user_id: string
          title: string | null
          billing_date: string
          status: 'planned' | 'invoiced' | 'paid'
          created_at: string
        },
        {
          id?: string
          client_id: string
          user_id: string
          title?: string | null
          billing_date: string
          status?: 'planned' | 'invoiced' | 'paid'
          created_at?: string
        },
        {
          id?: string
          client_id?: string
          user_id?: string
          title?: string | null
          billing_date?: string
          status?: 'planned' | 'invoiced' | 'paid'
          created_at?: string
        }
      >
      billing_line_items: TableDef<
        {
          id: string
          billing_id: string
          billing_item_id: string | null
          amount_at_time: number
          covered_period_start: string | null
          description: string | null
        },
        {
          id?: string
          billing_id: string
          billing_item_id?: string | null
          amount_at_time: number
          covered_period_start?: string | null
          description?: string | null
        },
        {
          id?: string
          billing_id?: string
          billing_item_id?: string | null
          amount_at_time?: number
          covered_period_start?: string | null
          description?: string | null
        }
      >
    }
    Views: Record<string, never>
    Functions: {
      delete_user_cascade: {
        Args: { p_user_id: string }
        Returns: undefined
      }
    }
  }
}

export const supabase = createClient<Database>(url, anonKey)
