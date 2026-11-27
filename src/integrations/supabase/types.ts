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
      loans: {
        Row: {
          balance: number
          created_at: string
          id: string
          principal: number
          user_id: string
        }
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
      plots: {
        Row: {
          building: string | null
          id: number
          level: number
          loan_id: string | null
          owner_id: string | null
          terrain: string
        }
        Insert: {
          building?: string | null
          id: number
          level?: number
          loan_id?: string | null
          owner_id?: string | null
          terrain: string
        }
        Update: {
          building?: string | null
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
          bank_accrual: string
          coins: number
          created_at: string
          id: string
          job: string | null
          last_collect: string
          quest_ends_at: string | null
          quest_id: string | null
          quests_done: number
          savings: number
          username: string
        }
        Insert: {
          bank_accrual?: string
          coins?: number
          created_at?: string
          id: string
          job?: string | null
          last_collect?: string
          quest_ends_at?: string | null
          quest_id?: string | null
          quests_done?: number
          savings?: number
          username: string
        }
        Update: {
          bank_accrual?: string
          coins?: number
          created_at?: string
          id?: string
          job?: string | null
          last_collect?: string
          quest_ends_at?: string | null
          quest_id?: string | null
          quests_done?: number
          savings?: number
          username?: string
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
      stock_holdings: {
        Row: {
          shares: number
          ticker: string
          user_id: string
        }
        Insert: {
          shares?: number
          ticker: string
          user_id: string
        }
        Update: {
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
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
      choose_job: { Args: { _job: string }; Returns: undefined }
      claim_quest: { Args: never; Returns: number }
      g_allowed: { Args: { b: string; t: string }; Returns: boolean }
      g_bank_accrue: { Args: { uid: string }; Returns: undefined }
      g_build_cost: { Args: { b: string }; Returns: number }
      g_built_near: { Args: { pid: number }; Returns: number }
      g_collect: { Args: { uid: string }; Returns: undefined }
      g_construction_index: { Args: never; Returns: number }
      g_cost: { Args: { b: string }; Returns: number }
      g_income: { Args: { b: string; lvl: number; t: string }; Returns: number }
      g_land_price: { Args: { pid: number }; Returns: number }
      g_market_index: { Args: never; Returns: number }
      g_plot_value: {
        Args: { b: string; lvl: number; t: string }
        Returns: number
      }
      g_plot_value_id: { Args: { pid: number }; Returns: number }
      g_rent: { Args: { pid: number }; Returns: number }
      g_rent_base: { Args: { pid: number }; Returns: number }
      g_stock_price: {
        Args: { _bucket: number; _ticker: string }
        Returns: number
      }
      g_take_bet: { Args: { _amount: number; uid: string }; Returns: undefined }
      g_take_bet2: {
        Args: { _amount: number; uid: string }
        Returns: undefined
      }
      g_terrain_mult: { Args: { t: string }; Returns: number }
      g_valid_job: { Args: { j: string }; Returns: boolean }
      game_action: {
        Args: { _action: string; _building?: string; _plot: number }
        Returns: undefined
      }
      game_collect: { Args: never; Returns: undefined }
      start_quest: { Args: { _quest: string }; Returns: undefined }
      trade_stock: {
        Args: { _qty: number; _ticker: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
