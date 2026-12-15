export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      board_tables: {
        Row: {
          created_at: string
          created_by: string
          game: string
          id: string
          log: string | null
          name: string
          pot: number
          seats: string[]
          stake: number
          state: Json | null
          status: string
          turn: number
          updated_at: string
          winner: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          game: string
          id?: string
          log?: string | null
          name: string
          pot?: number
          seats: string[]
          stake: number
          state?: Json | null
          status?: string
          turn?: number
          updated_at?: string
          winner?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          game?: string
          id?: string
          log?: string | null
          name?: string
          pot?: number
          seats?: string[]
          stake?: number
          state?: Json | null
          status?: string
          turn?: number
          updated_at?: string
          winner?: string | null
        }
        Relationships: []
      }
      card_hands: {
        Row: {
          cards: number[]
          seat: number
          table_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cards: number[]
          seat: number
          table_id: string
          user_id: string
        }
        Update: {
          cards?: number[]
          seat?: number
          table_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_hands_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "card_tables"
            referencedColumns: ["id"]
          },
        ]
      }
      card_tables: {
        Row: {
          counts: number[]
          created_at: string
          created_by: string
          game: string
          id: string
          last_play: Json | null
          log: string | null
          name: string
          passed: number[]
          pot: number
          sam_caller: number | null
          seats: string[]
          stake: number
          status: string
          turn: number
          updated_at: string
          winner: string | null
        }
        ComputedFields: never
        Insert: {
          counts?: number[]
          created_at?: string
          created_by: string
          game: string
          id?: string
          last_play?: Json | null
          log?: string | null
          name: string
          passed?: number[]
          pot?: number
          sam_caller?: number | null
          seats?: string[]
          stake: number
          status?: string
          turn?: number
          updated_at?: string
          winner?: string | null
        }
        Update: {
          counts?: number[]
          created_at?: string
          created_by?: string
          game?: string
          id?: string
          last_play?: Json | null
          log?: string | null
          name?: string
          passed?: number[]
          pot?: number
          sam_caller?: number | null
          seats?: string[]
          stake?: number
          status?: string
          turn?: number
          updated_at?: string
          winner?: string | null
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          body: string
          created_at: string
          id: number
          province: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: number
          province: number
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: number
          province?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      city_events: {
        Row: {
          cost: number
          ends_at: string
          id: number
          kind: string
          province: number | null
          song: number | null
          starts_at: string
          title: string
        }
        ComputedFields: never
        Insert: {
          cost?: number
          ends_at?: string
          id?: number
          kind: string
          province?: number | null
          song?: number | null
          starts_at?: string
          title: string
        }
        Update: {
          cost?: number
          ends_at?: string
          id?: number
          kind?: string
          province?: number | null
          song?: number | null
          starts_at?: string
          title?: string
        }
        Relationships: []
      }
      companies: {
        Row: {
          cash: number
          created_at: string
          id: string
          industry: string
          last_profit: number
          last_revenue: number
          name: string
          owner_id: string
          plot_id: number
          productivity: number
          settled_at: string
          shares_total: number
          tasks_done: number
        }
        ComputedFields: never
        Insert: {
          cash?: number
          created_at?: string
          id?: string
          industry: string
          last_profit?: number
          last_revenue?: number
          name: string
          owner_id: string
          plot_id: number
          productivity?: number
          settled_at?: string
          shares_total?: number
          tasks_done?: number
        }
        Update: {
          cash?: number
          created_at?: string
          id?: string
          industry?: string
          last_profit?: number
          last_revenue?: number
          name?: string
          owner_id?: string
          plot_id?: number
          productivity?: number
          settled_at?: string
          shares_total?: number
          tasks_done?: number
        }
        Relationships: [
          {
            foreignKeyName: "companies_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companies_plot_id_fkey"
            columns: ["plot_id"]
            isOneToOne: true
            referencedRelation: "plots"
            referencedColumns: ["id"]
          },
        ]
      }
      company_reports: {
        Row: {
          company_id: string
          cost: number
          created_at: string
          demand: number
          dividend: number
          id: number
          profit: number
          revenue: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          cost: number
          created_at?: string
          demand: number
          dividend: number
          id?: number
          profit: number
          revenue: number
        }
        Update: {
          company_id?: string
          cost?: number
          created_at?: string
          demand?: number
          dividend?: number
          id?: number
          profit?: number
          revenue?: number
        }
        Relationships: [
          {
            foreignKeyName: "company_reports_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_shares: {
        Row: {
          company_id: string
          shares: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          shares: number
          user_id: string
        }
        Update: {
          company_id?: string
          shares?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_shares_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_shares_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      company_tasks: {
        Row: {
          company_id: string
          created_at: string
          done: boolean
          duration_sec: number
          ends_at: string | null
          id: string
          reward: number
          taken_by: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          done?: boolean
          duration_sec: number
          ends_at?: string | null
          id?: string
          reward: number
          taken_by?: string | null
          title: string
        }
        Update: {
          company_id?: string
          created_at?: string
          done?: boolean
          duration_sec?: number
          ends_at?: string | null
          id?: string
          reward?: number
          taken_by?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_tasks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_tasks_taken_by_fkey"
            columns: ["taken_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      earned_titles: {
        Row: {
          earned_at: string
          title_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          earned_at?: string
          title_key: string
          user_id: string
        }
        Update: {
          earned_at?: string
          title_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "earned_titles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      economy_policy: {
        Row: {
          fish_contract: string
          fish_goal: number
          fish_multiplier: number
          id: number
          lease_until: string | null
          next_run_at: string
          note: string
          pause_reason: string | null
          paused: boolean
          rate_failures: number
          relief_multiplier: number
          rent_multiplier: number
          updated_at: string
          wage_multiplier: number
          work_contract: string
          work_goal: number
        }
        ComputedFields: never
        Insert: {
          fish_contract?: string
          fish_goal?: number
          fish_multiplier?: number
          id?: number
          lease_until?: string | null
          next_run_at?: string
          note?: string
          pause_reason?: string | null
          paused?: boolean
          rate_failures?: number
          relief_multiplier?: number
          rent_multiplier?: number
          updated_at?: string
          wage_multiplier?: number
          work_contract?: string
          work_goal?: number
        }
        Update: {
          fish_contract?: string
          fish_goal?: number
          fish_multiplier?: number
          id?: number
          lease_until?: string | null
          next_run_at?: string
          note?: string
          pause_reason?: string | null
          paused?: boolean
          rate_failures?: number
          relief_multiplier?: number
          rent_multiplier?: number
          updated_at?: string
          wage_multiplier?: number
          work_contract?: string
          work_goal?: number
        }
        Relationships: []
      }
      farm_beds: {
        Row: {
          cost_basis: number
          fertilized: boolean
          item_id: string
          pests_cleared: boolean
          planted_at: string
          ready_at: string
          remaining: number
          slot: number
          user_id: string
          watered: boolean
        }
        ComputedFields: never
        Insert: {
          cost_basis?: number
          fertilized?: boolean
          item_id: string
          pests_cleared?: boolean
          planted_at?: string
          ready_at: string
          remaining?: number
          slot: number
          user_id: string
          watered?: boolean
        }
        Update: {
          cost_basis?: number
          fertilized?: boolean
          item_id?: string
          pests_cleared?: boolean
          planted_at?: string
          ready_at?: string
          remaining?: number
          slot?: number
          user_id?: string
          watered?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "farm_beds_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "farm_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_catalog: {
        Row: {
          duration_sec: number
          id: string
          ingredients: NonNullable<Json>
          kind: string
          name: string
          price: number
          sell_price: number
          sprites: number[]
        }
        ComputedFields: never
        Insert: {
          duration_sec: number
          id: string
          ingredients?: NonNullable<Json>
          kind: string
          name: string
          price: number
          sell_price: number
          sprites: number[]
        }
        Update: {
          duration_sec?: number
          id?: string
          ingredients?: NonNullable<Json>
          kind?: string
          name?: string
          price?: number
          sell_price?: number
          sprites?: number[]
        }
        Relationships: []
      }
      farm_inventory: {
        Row: {
          cost_basis: number
          item_id: string
          quantity: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cost_basis?: number
          item_id: string
          quantity?: number
          user_id: string
        }
        Update: {
          cost_basis?: number
          item_id?: string
          quantity?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "farm_inventory_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "farm_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_visits: {
        Row: {
          day: string
          owner_id: string
          stolen: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          owner_id: string
          stolen?: number
          user_id: string
        }
        Update: {
          day?: string
          owner_id?: string
          stolen?: number
          user_id?: string
        }
        Relationships: []
      }
      fishing_catches: {
        Row: {
          bait_cost: number
          caught_at: string
          fish_id: string
          id: string
          kept: boolean
          new_record: boolean
          session_id: string
          size_cm: number
          size_decimal: number | null
          sold: boolean
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          bait_cost?: number
          caught_at?: string
          fish_id: string
          id?: string
          kept?: boolean
          new_record?: boolean
          session_id: string
          size_cm: number
          size_decimal?: number | null
          sold?: boolean
          user_id: string
          value: number
        }
        Update: {
          bait_cost?: number
          caught_at?: string
          fish_id?: string
          id?: string
          kept?: boolean
          new_record?: boolean
          session_id?: string
          size_cm?: number
          size_decimal?: number | null
          sold?: boolean
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "fishing_catches_fish_id_fkey"
            columns: ["fish_id"]
            isOneToOne: false
            referencedRelation: "fishing_species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fishing_catches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fishing_gear: {
        Row: {
          equipped_rod: string
          held_catch_id: string | null
          owned_rods: string[]
          rod_level: number
          shrimp: number
          user_id: string
          worms: number
        }
        ComputedFields: never
        Insert: {
          equipped_rod?: string
          held_catch_id?: string | null
          owned_rods?: string[]
          rod_level?: number
          shrimp?: number
          user_id: string
          worms?: number
        }
        Update: {
          equipped_rod?: string
          held_catch_id?: string | null
          owned_rods?: string[]
          rod_level?: number
          shrimp?: number
          user_id?: string
          worms?: number
        }
        Relationships: [
          {
            foreignKeyName: "fishing_gear_equipped_rod_fkey"
            columns: ["equipped_rod"]
            isOneToOne: false
            referencedRelation: "fishing_rods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fishing_gear_held_catch_id_fkey"
            columns: ["held_catch_id"]
            isOneToOne: false
            referencedRelation: "fishing_catches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fishing_gear_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fishing_presence: {
        Row: {
          aim: number
          spot: string
          stage: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aim?: number
          spot: string
          stage: string
          updated_at?: string
          user_id: string
        }
        Update: {
          aim?: number
          spot?: string
          stage?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fishing_presence_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fishing_rods: {
        Row: {
          hook_bonus_ms: number
          id: string
          large_bonus: number
          level: number
          name: string
          price: number
        }
        ComputedFields: never
        Insert: {
          hook_bonus_ms: number
          id: string
          large_bonus: number
          level: number
          name: string
          price: number
        }
        Update: {
          hook_bonus_ms?: number
          id?: string
          large_bonus?: number
          level?: number
          name?: string
          price?: number
        }
        Relationships: []
      }
      fishing_sessions: {
        Row: {
          bait_cost: number
          bite_at: string | null
          cursor: number
          fish_id: string | null
          hook_at: string | null
          id: string
          last_step: string | null
          nibble_count: number
          progress: number
          rod_level: number
          seed: number
          size_cm: number | null
          size_decimal: number | null
          spot: string
          stage: string
          tension: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bait_cost?: number
          bite_at?: string | null
          cursor?: number
          fish_id?: string | null
          hook_at?: string | null
          id?: string
          last_step?: string | null
          nibble_count?: number
          progress?: number
          rod_level?: number
          seed?: number
          size_cm?: number | null
          size_decimal?: number | null
          spot?: string
          stage?: string
          tension?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          bait_cost?: number
          bite_at?: string | null
          cursor?: number
          fish_id?: string | null
          hook_at?: string | null
          id?: string
          last_step?: string | null
          nibble_count?: number
          progress?: number
          rod_level?: number
          seed?: number
          size_cm?: number | null
          size_decimal?: number | null
          spot?: string
          stage?: string
          tension?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fishing_sessions_fish_id_fkey"
            columns: ["fish_id"]
            isOneToOne: false
            referencedRelation: "fishing_species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fishing_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fishing_species: {
        Row: {
          bite_window_ms: number
          id: string
          max_cm: number
          min_cm: number
          name: string
          price: number
          rarity: number
          size_tier: number
          spot: string
          stylized: boolean
        }
        ComputedFields: never
        Insert: {
          bite_window_ms?: number
          id: string
          max_cm: number
          min_cm: number
          name: string
          price: number
          rarity: number
          size_tier?: number
          spot: string
          stylized?: boolean
        }
        Update: {
          bite_window_ms?: number
          id?: string
          max_cm?: number
          min_cm?: number
          name?: string
          price?: number
          rarity?: number
          size_tier?: number
          spot?: string
          stylized?: boolean
        }
        Relationships: []
      }
      game_rounds: {
        Row: {
          created_at: string
          game: string
          result: NonNullable<Json>
          round: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game: string
          result: NonNullable<Json>
          round: number
        }
        Update: {
          created_at?: string
          game?: string
          result?: NonNullable<Json>
          round?: number
        }
        Relationships: []
      }
      home_items: {
        Row: {
          created_at: string
          id: string
          item_id: string
          placed: boolean
          rot: number
          user_id: string
          x: number
          z: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          placed?: boolean
          rot?: number
          user_id: string
          x?: number
          z?: number
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          placed?: boolean
          rot?: number
          user_id?: string
          x?: number
          z?: number
        }
        Relationships: [
          {
            foreignKeyName: "home_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "shop_items"
            referencedColumns: ["id"]
          },
        ]
      }
      income_events: {
        Row: {
          created_at: string
          id: string
          profit: number
          relief: number
          source: string
          tax: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          profit: number
          relief?: number
          source: string
          tax?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          profit?: number
          relief?: number
          source?: string
          tax?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "income_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      land_auctions: {
        Row: {
          created_at: string
          current_bid: number | null
          ends_at: string
          id: string
          leader_id: string | null
          plot_id: number
          seller_id: string
          start_price: number
          status: string
          step: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_bid?: number | null
          ends_at: string
          id?: string
          leader_id?: string | null
          plot_id: number
          seller_id: string
          start_price: number
          status?: string
          step: number
        }
        Update: {
          created_at?: string
          current_bid?: number | null
          ends_at?: string
          id?: string
          leader_id?: string | null
          plot_id?: number
          seller_id?: string
          start_price?: number
          status?: string
          step?: number
        }
        Relationships: [
          {
            foreignKeyName: "land_auctions_leader_id_fkey"
            columns: ["leader_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "land_auctions_plot_id_fkey"
            columns: ["plot_id"]
            isOneToOne: false
            referencedRelation: "plots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "land_auctions_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      land_offers: {
        Row: {
          created_at: string
          from_id: string
          id: string
          plot_id: number
          price: number
          status: string
          to_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_id: string
          id?: string
          plot_id: number
          price: number
          status?: string
          to_id: string
        }
        Update: {
          created_at?: string
          from_id?: string
          id?: string
          plot_id?: number
          price?: number
          status?: string
          to_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "land_offers_from_id_fkey"
            columns: ["from_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "land_offers_plot_id_fkey"
            columns: ["plot_id"]
            isOneToOne: false
            referencedRelation: "plots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "land_offers_to_id_fkey"
            columns: ["to_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_title_rankings: {
        Row: {
          category: string
          rank: number
          score: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          rank: number
          score: number
          user_id: string
        }
        Update: {
          category?: string
          rank?: number
          score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_title_rankings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_title_state: {
        Row: {
          id: number
          next_at: string
          refreshed_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          next_at?: string
          refreshed_at?: string
        }
        Update: {
          id?: number
          next_at?: string
          refreshed_at?: string
        }
        Relationships: []
      }
      live_title_totals: {
        Row: {
          category: string
          reached_at: string
          score: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          reached_at?: string
          score?: number
          user_id: string
        }
        Update: {
          category?: string
          reached_at?: string
          score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_title_totals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      loans: {
        Row: {
          balance: number
          created_at: string
          id: string
          principal: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance: number
          created_at?: string
          id?: string
          principal: number
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          id?: string
          principal?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      market_state: {
        Row: {
          base_index: number
          demand: NonNullable<Json>
          id: number
          note: string | null
          npc_at: string
          npc_note: string | null
          shop_index: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_index?: number
          demand?: NonNullable<Json>
          id?: number
          note?: string | null
          npc_at?: string
          npc_note?: string | null
          shop_index?: number
          updated_at?: string
        }
        Update: {
          base_index?: number
          demand?: NonNullable<Json>
          id?: number
          note?: string | null
          npc_at?: string
          npc_note?: string | null
          shop_index?: number
          updated_at?: string
        }
        Relationships: []
      }
      notices: {
        Row: {
          body: string
          created_at: string
          id: number
          seen: boolean
          user_id: string
          visit: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: never
          seen?: boolean
          user_id: string
          visit?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          id?: never
          seen?: boolean
          user_id?: string
          visit?: string | null
        }
        Relationships: []
      }
      owned_items: {
        Row: {
          item_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          item_id: string
          user_id: string
        }
        Update: {
          item_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "owned_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "shop_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "owned_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      plot_decor: {
        Row: {
          item_id: string
          plot_id: number
          slot: number
        }
        ComputedFields: never
        Insert: {
          item_id: string
          plot_id: number
          slot: number
        }
        Update: {
          item_id?: string
          plot_id?: number
          slot?: number
        }
        Relationships: [
          {
            foreignKeyName: "plot_decor_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "shop_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plot_decor_plot_id_fkey"
            columns: ["plot_id"]
            isOneToOne: false
            referencedRelation: "plots"
            referencedColumns: ["id"]
          },
        ]
      }
      plots: {
        Row: {
          building: string | null
          cost_basis: number
          id: number
          level: number
          loan_id: string | null
          owner_id: string | null
          terrain: string
        }
        ComputedFields: never
        Insert: {
          building?: string | null
          cost_basis?: number
          id: number
          level?: number
          loan_id?: string | null
          owner_id?: string | null
          terrain: string
        }
        Update: {
          building?: string | null
          cost_basis?: number
          id?: number
          level?: number
          loan_id?: string | null
          owner_id?: string | null
          terrain?: string
        }
        Relationships: [
          {
            foreignKeyName: "plots_loan_id_fkey"
            columns: ["loan_id"]
            isOneToOne: false
            referencedRelation: "loans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plots_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          approved: boolean
          backpack: string | null
          bank_accrual: string
          banned: boolean
          coins: number
          created_at: string
          edu_level: number
          gems: number
          glasses: string | null
          hat: string | null
          id: string
          jail_until: string | null
          jewelry: string | null
          job: string | null
          last_audit: string
          last_collect: string
          last_spin: string | null
          last_steal: string | null
          login_name: string | null
          outfit: string | null
          pants: string | null
          pet: string | null
          player_code: number | null
          province: number
          quest_ends_at: string | null
          quest_id: string | null
          quests_done: number
          sam_wins: number
          savings: number
          school_day: number
          school_done_today: number
          school_level: number | null
          school_repeats: number
          school_started: string | null
          shoes: string | null
          social_zone: string
          steal_day: string | null
          steals_today: number
          stolen_unaudited: number
          times_caught: number
          title: string | null
          username: string
          vehicle: string | null
          wings: string | null
          work_day: string | null
          work_streak: number
          world_zone: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          backpack?: string | null
          bank_accrual?: string
          banned?: boolean
          coins?: number
          created_at?: string
          edu_level?: number
          gems?: number
          glasses?: string | null
          hat?: string | null
          id: string
          jail_until?: string | null
          jewelry?: string | null
          job?: string | null
          last_audit?: string
          last_collect?: string
          last_spin?: string | null
          last_steal?: string | null
          login_name?: string | null
          outfit?: string | null
          pants?: string | null
          pet?: string | null
          player_code?: number | null
          province?: number
          quest_ends_at?: string | null
          quest_id?: string | null
          quests_done?: number
          sam_wins?: number
          savings?: number
          school_day?: number
          school_done_today?: number
          school_level?: number | null
          school_repeats?: number
          school_started?: string | null
          shoes?: string | null
          social_zone?: string
          steal_day?: string | null
          steals_today?: number
          stolen_unaudited?: number
          times_caught?: number
          title?: string | null
          username: string
          vehicle?: string | null
          wings?: string | null
          work_day?: string | null
          work_streak?: number
          world_zone?: string
        }
        Update: {
          approved?: boolean
          backpack?: string | null
          bank_accrual?: string
          banned?: boolean
          coins?: number
          created_at?: string
          edu_level?: number
          gems?: number
          glasses?: string | null
          hat?: string | null
          id?: string
          jail_until?: string | null
          jewelry?: string | null
          job?: string | null
          last_audit?: string
          last_collect?: string
          last_spin?: string | null
          last_steal?: string | null
          login_name?: string | null
          outfit?: string | null
          pants?: string | null
          pet?: string | null
          player_code?: number | null
          province?: number
          quest_ends_at?: string | null
          quest_id?: string | null
          quests_done?: number
          sam_wins?: number
          savings?: number
          school_day?: number
          school_done_today?: number
          school_level?: number | null
          school_repeats?: number
          school_started?: string | null
          shoes?: string | null
          social_zone?: string
          steal_day?: string | null
          steals_today?: number
          stolen_unaudited?: number
          times_caught?: number
          title?: string | null
          username?: string
          vehicle?: string | null
          wings?: string | null
          work_day?: string | null
          work_streak?: number
          world_zone?: string
        }
        Relationships: []
      }
      provinces: {
        Row: {
          idx: number
          land_mult: number
          lat: number
          lng: number
          name: string
          wage_mult: number
        }
        ComputedFields: never
        Insert: {
          idx: number
          land_mult: number
          lat: number
          lng: number
          name: string
          wage_mult: number
        }
        Update: {
          idx?: number
          land_mult?: number
          lat?: number
          lng?: number
          name?: string
          wage_mult?: number
        }
        Relationships: []
      }
      quests: {
        Row: {
          duration_sec: number
          id: string
          job: string
          npc: string
          npc_icon: string
          reward: number
          sort: number
          title: string
        }
        ComputedFields: never
        Insert: {
          duration_sec: number
          id: string
          job: string
          npc: string
          npc_icon: string
          reward: number
          sort?: number
          title: string
        }
        Update: {
          duration_sec?: number
          id?: string
          job?: string
          npc?: string
          npc_icon?: string
          reward?: number
          sort?: number
          title?: string
        }
        Relationships: []
      }
      rentals: {
        Row: {
          plot_id: number
          started_at: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          plot_id: number
          started_at?: string
          tenant_id: string
        }
        Update: {
          plot_id?: number
          started_at?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rentals_plot_id_fkey"
            columns: ["plot_id"]
            isOneToOne: true
            referencedRelation: "plots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rentals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_claims: {
        Row: {
          created_at: string
          key: string
          period: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
          period: string
          user_id: string
        }
        Update: {
          created_at?: string
          key?: string
          period?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reward_claims_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      round_bets: {
        Row: {
          all_in: boolean
          amount: number
          bonus: number
          created_at: string
          game: string
          id: number
          payout: number
          pick: string
          request_id: string | null
          round: number
          settled: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          all_in?: boolean
          amount: number
          bonus?: number
          created_at?: string
          game: string
          id?: number
          payout?: number
          pick: string
          request_id?: string | null
          round: number
          settled?: boolean
          user_id: string
        }
        Update: {
          all_in?: boolean
          amount?: number
          bonus?: number
          created_at?: string
          game?: string
          id?: number
          payout?: number
          pick?: string
          request_id?: string | null
          round?: number
          settled?: boolean
          user_id?: string
        }
        Relationships: []
      }
      school_questions: {
        Row: {
          answer: number
          question: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer: number
          question: string
          user_id: string
        }
        Update: {
          answer?: number
          question?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_questions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_items: {
        Row: {
          color: string | null
          gem_price: number | null
          icon: string
          id: string
          kind: string
          name: string
          price: number
          sort: number
          speed: number
          style: string | null
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          gem_price?: number | null
          icon: string
          id: string
          kind: string
          name: string
          price: number
          sort?: number
          speed?: number
          style?: string | null
        }
        Update: {
          color?: string | null
          gem_price?: number | null
          icon?: string
          id?: string
          kind?: string
          name?: string
          price?: number
          sort?: number
          speed?: number
          style?: string | null
        }
        Relationships: []
      }
      sky_boss_damage: {
        Row: {
          boss_id: string
          cycle: number
          damage: number
          display_name: string
          is_bot: boolean
          last_attack_seq: number
          last_hit_at: string
          last_seen: string
          participant_key: string
          user_id: string | null
          x: number
          y: number
          z: number
        }
        ComputedFields: never
        Insert: {
          boss_id: string
          cycle: number
          damage?: number
          display_name: string
          is_bot?: boolean
          last_attack_seq?: number
          last_hit_at?: string
          last_seen?: string
          participant_key: string
          user_id?: string | null
          x?: number
          y?: number
          z?: number
        }
        Update: {
          boss_id?: string
          cycle?: number
          damage?: number
          display_name?: string
          is_bot?: boolean
          last_attack_seq?: number
          last_hit_at?: string
          last_seen?: string
          participant_key?: string
          user_id?: string | null
          x?: number
          y?: number
          z?: number
        }
        Relationships: [
          {
            foreignKeyName: "sky_boss_damage_boss_id_fkey"
            columns: ["boss_id"]
            isOneToOne: false
            referencedRelation: "sky_bosses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sky_boss_damage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sky_bosses: {
        Row: {
          arena_height: number
          arena_radius: number
          attack_at: string | null
          attack_kind: string | null
          attack_radius: number | null
          attack_resolved: boolean
          attack_seq: number
          attack_started_at: string | null
          attack_x: number | null
          attack_y: number | null
          attack_z: number | null
          base_hp: number
          burst_stage: number
          cycle: number
          enraged: boolean
          hp: number
          id: string
          last_bot_at: string
          last_damage_at: string | null
          last_move_at: string
          max_hp: number
          next_attack_at: string
          owner_changed_at: string | null
          owner_damage: number
          owner_key: string | null
          owner_name: string | null
          participants: number
          respawn_at: string | null
          revision: number
          shield_until: string | null
          target_key: string | null
          updated_at: string
          x: number
          y: number
          z: number
        }
        ComputedFields: never
        Insert: {
          arena_height?: number
          arena_radius?: number
          attack_at?: string | null
          attack_kind?: string | null
          attack_radius?: number | null
          attack_resolved?: boolean
          attack_seq?: number
          attack_started_at?: string | null
          attack_x?: number | null
          attack_y?: number | null
          attack_z?: number | null
          base_hp: number
          burst_stage?: number
          cycle?: number
          enraged?: boolean
          hp: number
          id: string
          last_bot_at?: string
          last_damage_at?: string | null
          last_move_at?: string
          max_hp: number
          next_attack_at?: string
          owner_changed_at?: string | null
          owner_damage?: number
          owner_key?: string | null
          owner_name?: string | null
          participants?: number
          respawn_at?: string | null
          revision?: number
          shield_until?: string | null
          target_key?: string | null
          updated_at?: string
          x: number
          y: number
          z: number
        }
        Update: {
          arena_height?: number
          arena_radius?: number
          attack_at?: string | null
          attack_kind?: string | null
          attack_radius?: number | null
          attack_resolved?: boolean
          attack_seq?: number
          attack_started_at?: string | null
          attack_x?: number | null
          attack_y?: number | null
          attack_z?: number | null
          base_hp?: number
          burst_stage?: number
          cycle?: number
          enraged?: boolean
          hp?: number
          id?: string
          last_bot_at?: string
          last_damage_at?: string | null
          last_move_at?: string
          max_hp?: number
          next_attack_at?: string
          owner_changed_at?: string | null
          owner_damage?: number
          owner_key?: string | null
          owner_name?: string | null
          participants?: number
          respawn_at?: string | null
          revision?: number
          shield_until?: string | null
          target_key?: string | null
          updated_at?: string
          x?: number
          y?: number
          z?: number
        }
        Relationships: [
          {
            foreignKeyName: "sky_bosses_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "sky_monster_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      sky_equipment_catalog: {
        Row: {
          attack: number
          class_id: string
          defense: number
          description: string
          item_key: string
          name: string
          rarity: string
          req_level: number
          set_key: string | null
          slot: string
        }
        ComputedFields: never
        Insert: {
          attack?: number
          class_id: string
          defense?: number
          description: string
          item_key: string
          name: string
          rarity: string
          req_level?: number
          set_key?: string | null
          slot: string
        }
        Update: {
          attack?: number
          class_id?: string
          defense?: number
          description?: string
          item_key?: string
          name?: string
          rarity?: string
          req_level?: number
          set_key?: string | null
          slot?: string
        }
        Relationships: []
      }
      sky_forge_receipts: {
        Row: {
          fingerprint: NonNullable<Json>
          request_id: string
          result: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          fingerprint: NonNullable<Json>
          request_id: string
          result: NonNullable<Json>
          user_id: string
        }
        Update: {
          fingerprint?: NonNullable<Json>
          request_id?: string
          result?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sky_forge_receipts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sky_gear: {
        Row: {
          item_id: string
          slot: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          item_id: string
          slot: string
          user_id: string
        }
        Update: {
          item_id?: string
          slot?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sky_gear_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "sky_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sky_gear_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sky_gear_sets: {
        Row: {
          bonuses: NonNullable<Json>
          level: number
          name: string
          set_key: string
        }
        ComputedFields: never
        Insert: {
          bonuses: NonNullable<Json>
          level: number
          name: string
          set_key: string
        }
        Update: {
          bonuses?: NonNullable<Json>
          level?: number
          name?: string
          set_key?: string
        }
        Relationships: []
      }
      sky_items: {
        Row: {
          acquired_at: string
          attributes: Json | null
          consumed_at: string | null
          id: string
          item_key: string
          listing_id: string | null
          locked: boolean
          name: string
          owner_id: string
          rarity: string
          source: string
          stats: NonNullable<Json>
          upgrade_plus: number
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string
          attributes?: Json | null
          consumed_at?: string | null
          id?: string
          item_key: string
          listing_id?: string | null
          locked?: boolean
          name: string
          owner_id: string
          rarity: string
          source: string
          stats?: NonNullable<Json>
          upgrade_plus?: number
        }
        Update: {
          acquired_at?: string
          attributes?: Json | null
          consumed_at?: string | null
          id?: string
          item_key?: string
          listing_id?: string | null
          locked?: boolean
          name?: string
          owner_id?: string
          rarity?: string
          source?: string
          stats?: NonNullable<Json>
          upgrade_plus?: number
        }
        Relationships: [
          {
            foreignKeyName: "sky_items_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "sky_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sky_items_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sky_listings: {
        Row: {
          buyer_id: string | null
          closed_at: string | null
          created_at: string
          id: string
          item_id: string
          item_snapshot: NonNullable<Json>
          price: number
          recipient_id: string | null
          request_id: string
          seller_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          buyer_id?: string | null
          closed_at?: string | null
          created_at?: string
          id?: string
          item_id: string
          item_snapshot: NonNullable<Json>
          price: number
          recipient_id?: string | null
          request_id: string
          seller_id: string
          status?: string
        }
        Update: {
          buyer_id?: string | null
          closed_at?: string | null
          created_at?: string
          id?: string
          item_id?: string
          item_snapshot?: NonNullable<Json>
          price?: number
          recipient_id?: string | null
          request_id?: string
          seller_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "sky_listings_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sky_listings_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "sky_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sky_listings_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sky_listings_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sky_monster_catalog: {
        Row: {
          aggro: number
          airborne: boolean
          boss: boolean
          id: string
          kind: string
          leash: number
          level: number
          max_hp: number
          name: string
          penya: number
          speed: number
          x: number
          xp: number
          y: number
          z: number
        }
        ComputedFields: never
        Insert: {
          aggro?: number
          airborne?: boolean
          boss?: boolean
          id: string
          kind: string
          leash?: number
          level: number
          max_hp: number
          name: string
          penya: number
          speed?: number
          x: number
          xp: number
          y: number
          z: number
        }
        Update: {
          aggro?: number
          airborne?: boolean
          boss?: boolean
          id?: string
          kind?: string
          leash?: number
          level?: number
          max_hp?: number
          name?: string
          penya?: number
          speed?: number
          x?: number
          xp?: number
          y?: number
          z?: number
        }
        Relationships: []
      }
      sky_pk_events: {
        Row: {
          attacker_id: string
          attacker_name: string
          boss_id: string
          created_at: string
          critical: boolean
          cycle: number
          damage: number
          id: number
          skill: number
          victim_hp: number
          victim_id: string
        }
        ComputedFields: never
        Insert: {
          attacker_id: string
          attacker_name: string
          boss_id: string
          created_at?: string
          critical?: boolean
          cycle: number
          damage: number
          id?: number
          skill: number
          victim_hp: number
          victim_id: string
        }
        Update: {
          attacker_id?: string
          attacker_name?: string
          boss_id?: string
          created_at?: string
          critical?: boolean
          cycle?: number
          damage?: number
          id?: number
          skill?: number
          victim_hp?: number
          victim_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sky_pk_events_attacker_id_fkey"
            columns: ["attacker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sky_pk_events_victim_id_fkey"
            columns: ["victim_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sky_players: {
        Row: {
          boss_kills: number
          class_id: string
          control_kind: string | null
          control_until: string | null
          cooldowns: NonNullable<Json>
          downed_at: string | null
          equipment_attack: number
          equipped_outfit_id: string | null
          equipped_outfit_key: string | null
          equipped_weapon_id: string | null
          equipped_weapon_key: string | null
          flying: boolean
          gear_stats: NonNullable<Json>
          hp: number
          kills: number
          last_tick: string
          level: number
          monsters: NonNullable<Json>
          mount_plus: number
          penya: number
          revision: number
          starter_weapon_plus: number
          total_stats: NonNullable<Json>
          user_id: string
          weapon_plus: number
          x: number
          xp: number
          y: number
          z: number
        }
        ComputedFields: never
        Insert: {
          boss_kills?: number
          class_id?: string
          control_kind?: string | null
          control_until?: string | null
          cooldowns?: NonNullable<Json>
          downed_at?: string | null
          equipment_attack?: number
          equipped_outfit_id?: string | null
          equipped_outfit_key?: string | null
          equipped_weapon_id?: string | null
          equipped_weapon_key?: string | null
          flying?: boolean
          gear_stats?: NonNullable<Json>
          hp?: number
          kills?: number
          last_tick?: string
          level?: number
          monsters?: NonNullable<Json>
          mount_plus?: number
          penya?: number
          revision?: number
          starter_weapon_plus?: number
          total_stats?: NonNullable<Json>
          user_id: string
          weapon_plus?: number
          x?: number
          xp?: number
          y?: number
          z?: number
        }
        Update: {
          boss_kills?: number
          class_id?: string
          control_kind?: string | null
          control_until?: string | null
          cooldowns?: NonNullable<Json>
          downed_at?: string | null
          equipment_attack?: number
          equipped_outfit_id?: string | null
          equipped_outfit_key?: string | null
          equipped_weapon_id?: string | null
          equipped_weapon_key?: string | null
          flying?: boolean
          gear_stats?: NonNullable<Json>
          hp?: number
          kills?: number
          last_tick?: string
          level?: number
          monsters?: NonNullable<Json>
          mount_plus?: number
          penya?: number
          revision?: number
          starter_weapon_plus?: number
          total_stats?: NonNullable<Json>
          user_id?: string
          weapon_plus?: number
          x?: number
          xp?: number
          y?: number
          z?: number
        }
        Relationships: [
          {
            foreignKeyName: "sky_players_equipped_outfit_id_fkey"
            columns: ["equipped_outfit_id"]
            isOneToOne: false
            referencedRelation: "sky_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sky_players_equipped_weapon_id_fkey"
            columns: ["equipped_weapon_id"]
            isOneToOne: false
            referencedRelation: "sky_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sky_players_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      social_challenges: {
        Row: {
          created_at: string
          expires_at: string
          game: string
          id: string
          receiver_id: string
          sender_id: string
          stake: number
          status: string
          table_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          game: string
          id?: string
          receiver_id: string
          sender_id: string
          stake?: number
          status?: string
          table_id?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          game?: string
          id?: string
          receiver_id?: string
          sender_id?: string
          stake?: number
          status?: string
          table_id?: string | null
        }
        Relationships: []
      }
      social_gifts: {
        Row: {
          cost: number
          created_at: string
          gift: string
          id: string
          receiver_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          cost?: number
          created_at?: string
          gift: string
          id?: string
          receiver_id: string
          sender_id: string
        }
        Update: {
          cost?: number
          created_at?: string
          gift?: string
          id?: string
          receiver_id?: string
          sender_id?: string
        }
        Relationships: []
      }
      social_links: {
        Row: {
          created_at: string
          id: string
          kind: string
          receiver_id: string
          sender_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          receiver_id: string
          sender_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          receiver_id?: string
          sender_id?: string
          status?: string
        }
        Relationships: []
      }
      stock_holdings: {
        Row: {
          cost_basis: number
          dividend_day: string | null
          held_since: string
          shares: number
          ticker: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cost_basis?: number
          dividend_day?: string | null
          held_since?: string
          shares?: number
          ticker: string
          user_id: string
        }
        Update: {
          cost_basis?: number
          dividend_day?: string | null
          held_since?: string
          shares?: number
          ticker?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_holdings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_trades: {
        Row: {
          created_at: string
          id: number
          price: number
          qty: number
          ticker: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          price: number
          qty: number
          ticker: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: number
          price?: number
          qty?: number
          ticker?: string
          user_id?: string
        }
        Relationships: []
      }
      table_presence: {
        Row: {
          seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          seen_at?: string
          user_id: string
        }
        Update: {
          seen_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tax_log: {
        Row: {
          amount: number
          created_at: string
          id: number
          kind: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: number
          kind: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: number
          kind?: string
          user_id?: string | null
        }
        Relationships: []
      }
      transfers: {
        Row: {
          amount: number
          created_at: string
          id: string
          note: string | null
          receiver_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          note?: string | null
          receiver_id: string
          sender_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          note?: string | null
          receiver_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transfers_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfers_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      treasury: {
        Row: {
          balance: number
          id: number
          last_event: string
          total_collected: number
          total_spent: number
        }
        ComputedFields: never
        Insert: {
          balance?: number
          id?: number
          last_event?: string
          total_collected?: number
          total_spent?: number
        }
        Update: {
          balance?: number
          id?: number
          last_event?: string
          total_collected?: number
          total_spent?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      weekly_title_results: {
        Row: {
          category: string
          finalized_at: string
          score: number
          user_id: string | null
          week_start: string
        }
        ComputedFields: never
        Insert: {
          category: string
          finalized_at?: string
          score: number
          user_id?: string | null
          week_start: string
        }
        Update: {
          category?: string
          finalized_at?: string
          score?: number
          user_id?: string | null
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_title_results_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_title_scores: {
        Row: {
          category: string
          reached_at: string
          score: number
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          category: string
          reached_at?: string
          score?: number
          user_id: string
          week_start: string
        }
        Update: {
          category?: string
          reached_at?: string
          score?: number
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_title_scores_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_action: {
        Args: {
          _action: string
          _amount?: number
          _plot?: number
          _user?: string
        }
        Returns: undefined
      }
      admin_list_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          id: string
          is_admin: boolean
          last_sign_in_at: string
        }[]
      }
      auction_bid: {
        Args: { _amount: number; _id: string }
        Returns: undefined
      }
      auction_cancel: { Args: { _id: string }; Returns: undefined }
      auction_create: {
        Args: { _minutes: number; _plot: number; _start: number; _step: number }
        Returns: string
      }
      auction_settle: { Args: { _id: string }; Returns: string }
      bank_action: {
        Args: {
          _action: string
          _amount?: number
          _loan?: string
          _plots?: number[]
        }
        Returns: undefined
      }
      bet_horse: { Args: { _amount: number; _horse: number }; Returns: Json }
      bet_horse_vnd: {
        Args: { _amount: number; _horse: number }
        Returns: Json
      }
      bet_taixiu: { Args: { _amount: number; _side: string }; Returns: Json }
      bet_taixiu_vnd: {
        Args: { _amount: number; _side: string }
        Returns: Json
      }
      buy_gem_fashion: { Args: { _item: string }; Returns: Json }
      card_charge: {
        Args: { _stake: number; _users: string[] }
        Returns: undefined
      }
      card_payout: {
        Args: { _pot: number; _stake: number; _user: string }
        Returns: number
      }
      choose_job: { Args: { _job: string }; Returns: undefined }
      claim_quest: { Args: Record<PropertyKey, never>; Returns: number }
      claim_reward: { Args: { _key: string }; Returns: number }
      company_action: {
        Args: {
          _action: string
          _amount?: number
          _company?: string
          _duration?: number
          _industry?: string
          _name?: string
          _plot?: number
          _task?: string
          _title?: string
        }
        Returns: undefined
      }
      company_settle_all: { Args: Record<PropertyKey, never>; Returns: number }
      economy_claim: { Args: { _key: string }; Returns: number }
      economy_contracts: { Args: Record<PropertyKey, never>; Returns: Json }
      economy_dividend: { Args: Record<PropertyKey, never>; Returns: number }
      economy_refresh: { Args: Record<PropertyKey, never>; Returns: undefined }
      economy_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      economy_summary: { Args: Record<PropertyKey, never>; Returns: Json }
      equip_title: { Args: { _key: string }; Returns: undefined }
      farm_action: {
        Args: {
          _action: string
          _item?: string
          _owner?: string
          _slot?: number
        }
        Returns: Json
      }
      fishing_action: {
        Args: {
          _action: string
          _bait?: string
          _catch?: string
          _holding?: boolean
          _session?: string
          _spot?: string
        }
        Returns: Json
      }
      fishing_inventory: { Args: Record<PropertyKey, never>; Returns: Json }
      fishing_release: { Args: { _catch: string }; Returns: undefined }
      fishing_showcases: { Args: Record<PropertyKey, never>; Returns: Json }
      g_achievements: { Args: { _user: string }; Returns: string[] }
      g_allowed: { Args: { b: string; t: string }; Returns: boolean }
      g_assert_active: { Args: { uid: string }; Returns: undefined }
      g_bank_accrue: { Args: { uid: string }; Returns: undefined }
      g_build_cost: { Args: { b: string }; Returns: number }
      g_built_near: { Args: { pid: number }; Returns: number }
      g_collect: { Args: { uid: string }; Returns: undefined }
      g_construction_index: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      g_controlled_result: {
        Args: {
          _base: Json
          _bets: Json
          _draw: number
          _game: string
          _r_allin: number
          _r_stake: number
        }
        Returns: Json
      }
      g_cost: { Args: { b: string }; Returns: number }
      g_distance_km: { Args: { a: number; b: number }; Returns: number }
      g_high_stakes_result: {
        Args: {
          _base: Json
          _bets: Json
          _draw: number
          _game: string
          _roll: number
        }
        Returns: Json
      }
      g_income: { Args: { b: string; lvl: number; t: string }; Returns: number }
      g_income_tax: {
        Args: { _profit: number; _source: string; _uid: string }
        Returns: number
      }
      g_is_player: { Args: Record<PropertyKey, never>; Returns: boolean }
      g_land_price: { Args: { pid: number }; Returns: number }
      g_live_title_key: {
        Args: { _category: string; _rank: number }
        Returns: string
      }
      g_live_title_refresh: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      g_market_index: { Args: Record<PropertyKey, never>; Returns: number }
      g_pay_from_treasury: {
        Args: { _amount: number; uid: string }
        Returns: number
      }
      g_plot_value: {
        Args: { b: string; lvl: number; t: string }
        Returns: number
      }
      g_plot_value_id: { Args: { pid: number }; Returns: number }
      g_progressive_tax: { Args: { _income: number }; Returns: number }
      g_rent: { Args: { pid: number }; Returns: number }
      g_rent_base: { Args: { pid: number }; Returns: number }
      g_round_cfg: { Args: { _game: string }; Returns: Record<string, unknown> }
      g_round_payout: {
        Args: {
          _all_in: boolean
          _amount: number
          _game: string
          _pick: string
          _res: Json
        }
        Returns: number
      }
      g_school_tick: { Args: { uid: string }; Returns: undefined }
      g_share_price: { Args: { cid: string }; Returns: number }
      g_signup_login_name: {
        Args: { _email: string; _metadata: Json }
        Returns: string
      }
      g_stock_price: {
        Args: { _bucket: number; _ticker: string }
        Returns: number
      }
      g_sync_titles: { Args: { _user: string }; Returns: string[] }
      g_take_bet: { Args: { _amount: number; uid: string }; Returns: undefined }
      g_take_bet2: {
        Args: { _amount: number; uid: string }
        Returns: undefined
      }
      g_tax: {
        Args: { _amount: number; _kind: string; uid: string }
        Returns: number
      }
      g_terrain_mult: { Args: { t: string }; Returns: number }
      g_title_category: { Args: { _key: string }; Returns: string }
      g_title_week: { Args: { _at?: string }; Returns: string }
      g_unlock_live_milestones: { Args: { _user: string }; Returns: undefined }
      g_valid_job: { Args: { j: string }; Returns: boolean }
      g_weekly_asset_score: { Args: { _user: string }; Returns: undefined }
      g_weekly_title_refresh: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      gamble_leaderboard: {
        Args: Record<PropertyKey, never>
        Returns: {
          bets: number
          net: number
          title: string
          user_id: string
          username: string
        }[]
      }
      game_action: {
        Args: { _action: string; _building?: string; _plot: number }
        Returns: undefined
      }
      game_collect: { Args: Record<PropertyKey, never>; Returns: undefined }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      home_invite: { Args: { _code: number }; Returns: undefined }
      home_place: {
        Args: {
          _id: string
          _placed: boolean
          _rot: number
          _x: number
          _z: number
        }
        Returns: undefined
      }
      live_title_board: { Args: Record<PropertyKey, never>; Returns: Json }
      npc_stake: { Args: { _amount: number }; Returns: boolean }
      npc_win: { Args: { _pot: number }; Returns: undefined }
      offer_create: {
        Args: { _code: number; _plot: number; _price: number }
        Returns: undefined
      }
      offer_respond: {
        Args: { _accept: boolean; _id: string }
        Returns: undefined
      }
      place_round_bet: {
        Args: {
          _all_in?: boolean
          _amount?: number
          _expected_round?: number
          _game: string
          _pick: string
          _request?: string
        }
        Returns: Json
      }
      quest_board: { Args: Record<PropertyKey, never>; Returns: Json }
      rename_character: {
        Args: { _expected: string; _name: string }
        Returns: Json
      }
      round_bet: {
        Args: { _amount: number; _game: string; _pick: string }
        Returns: number
      }
      round_settle: { Args: { _game: string; _round: number }; Returns: Json }
      round_settle_pending: { Args: { _game: string }; Returns: number }
      school_answer: { Args: { _answer: number }; Returns: boolean }
      school_enroll: { Args: Record<PropertyKey, never>; Returns: undefined }
      school_question: { Args: Record<PropertyKey, never>; Returns: string }
      school_sync: { Args: Record<PropertyKey, never>; Returns: undefined }
      send_chat: { Args: { _body: string }; Returns: undefined }
      shop_buy: { Args: { _item: string; _plot?: number }; Returns: number }
      shop_equip: { Args: { _item: string; _kind: string }; Returns: undefined }
      sky_action: {
        Args: {
          _action: string
          _flying?: boolean
          _skill?: number
          _target?: string
          _x?: number
          _y?: number
          _z?: number
        }
        Returns: Json
      }
      sky_apply_control: {
        Args: { _kind: string; _seconds: number; _user: string }
        Returns: boolean
      }
      sky_boss_check_burst: { Args: { _boss_id: string }; Returns: number }
      sky_boss_drop_player: {
        Args: { _boss_id: string; _user: string }
        Returns: boolean
      }
      sky_boss_frenzy: { Args: { _hp: number; _max: number }; Returns: boolean }
      sky_boss_grant: { Args: { _user: string }; Returns: Json }
      sky_boss_in_arena: {
        Args: { _boss_id: string; _x: number; _y: number; _z: number }
        Returns: boolean
      }
      sky_boss_leash: { Args: { _boss_id: string }; Returns: string }
      sky_boss_leave: { Args: Record<PropertyKey, never>; Returns: Json }
      sky_boss_pick_attack: {
        Args: { _boss_id: string; _tx: number; _tz: number }
        Returns: string
      }
      sky_boss_pick_target: { Args: { _boss_id: string }; Returns: string }
      sky_boss_player_hit: {
        Args: { _attempt: number; _boss_id: string; _user: string }
        Returns: Json
      }
      sky_boss_refresh_owner: { Args: { _boss_id: string }; Returns: Json }
      sky_boss_reset: { Args: { _boss_id: string }; Returns: undefined }
      sky_boss_speed: {
        Args: { _enraged: boolean; _hp: number; _max: number }
        Returns: number
      }
      sky_boss_tick: {
        Args: {
          _boss_id: string
          _user: string
          _x: number
          _y: number
          _z: number
        }
        Returns: Json
      }
      sky_boss_view: { Args: { _id: string }; Returns: Json }
      sky_calculate_total_stats: {
        Args: { _base: Json; _items: Json }
        Returns: Json
      }
      sky_control_immune: {
        Args: { _resist: number; _roll: number }
        Returns: boolean
      }
      sky_dismantle: {
        Args: { _expected_plus: number; _item: string }
        Returns: Json
      }
      sky_dismantle_stones: { Args: { _plus: number }; Returns: number }
      sky_edit_attributes: {
        Args: { _item: string; _stats: Json }
        Returns: Json
      }
      sky_equipment_action: {
        Args: { _action: string; _item?: string; _slot?: string }
        Returns: Json
      }
      sky_forge: {
        Args: {
          _expected_item: string
          _expected_plus: number
          _request_id: string
          _target: string
        }
        Returns: Json
      }
      sky_forge_chance: { Args: { _plus: number }; Returns: number }
      sky_forge_stones: { Args: { _plus: number }; Returns: number }
      sky_gear_action: {
        Args: { _action: string; _item?: string; _slot?: string }
        Returns: Json
      }
      sky_gear_damage:
        | {
            Args: {
              _defense: number
              _dodge: number
              _penetration: number
              _raw: number
              _roll: number
            }
            Returns: number
          }
        | {
            Args: {
              _defense: number
              _dodge: number
              _penetration: number
              _raw: number
              _roll: number
            }
            Returns: number
          }
      sky_gear_drop: {
        Args: { _boss: boolean; _user: string }
        Returns: string
      }
      sky_gear_leech: {
        Args: { _actual: number; _hp: number; _max_hp: number; _rate: number }
        Returns: number
      }
      sky_gear_market_read: {
        Args: {
          _before?: string
          _before_id?: string
          _level?: number
          _rarity?: string
          _scope?: string
          _search?: string
          _slot?: string
        }
        Returns: Json
      }
      sky_gear_recalc: { Args: { _user: string }; Returns: Json }
      sky_inventory: { Args: { _cursor?: string }; Returns: Json }
      sky_item_stats: { Args: { _i: Json }; Returns: Json }
      sky_item_view: { Args: { _i: Json }; Returns: Json }
      sky_market_create: {
        Args: {
          _item: string
          _price: number
          _recipient_code: number
          _request: string
        }
        Returns: Json
      }
      sky_market_read: {
        Args: {
          _before?: string
          _before_id?: string
          _rarity?: string
          _scope?: string
          _search?: string
        }
        Returns: Json
      }
      sky_market_respond: {
        Args: { _action: string; _expected_price: number; _listing: string }
        Returns: Json
      }
      sky_mob_home: { Args: { _m: Json }; Returns: Json }
      sky_mob_step: {
        Args: { _dt: number; _m: Json; _px: number; _py: number; _pz: number }
        Returns: Json
      }
      sky_mythic_roll: { Args: { _roll: number }; Returns: boolean }
      sky_pk_attack: {
        Args: {
          _flying: boolean
          _skill: number
          _victim: string
          _x: number
          _y: number
          _z: number
        }
        Returns: Json
      }
      sky_roll_stats: {
        Args: { _level: number; _rarity: string }
        Returns: Json
      }
      sky_upgrade_cost: { Args: { _plus: number }; Returns: number }
      social_action: {
        Args: {
          _action: string
          _id?: string
          _key?: string
          _stake?: number
          _target?: string
        }
        Returns: Json
      }
      spin_wheel: { Args: Record<PropertyKey, never>; Returns: Json }
      start_quest: { Args: { _quest: string }; Returns: undefined }
      state_audit: { Args: Record<PropertyKey, never>; Returns: Json }
      steal: { Args: { _target: string }; Returns: Json }
      table_heartbeat: { Args: Record<PropertyKey, never>; Returns: Json }
      trade_stock: {
        Args: { _qty: number; _ticker: string }
        Returns: undefined
      }
      transfer_money: {
        Args: { _amount: number; _code: number; _note?: string }
        Returns: undefined
      }
      travel: { Args: { _mode: string; _to: number }; Returns: number }
      treasury_tick: { Args: Record<PropertyKey, never>; Returns: undefined }
      weekly_title_board: { Args: Record<PropertyKey, never>; Returns: Json }
      world_move: { Args: { _expected?: string; _zone: string }; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
