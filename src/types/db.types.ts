// Generated from the sekka-dev database (Supabase MCP generate_typescript_types). Do not edit by hand.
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
      addresses: {
        Row: {
          apartment: string | null
          building: string | null
          created_at: string
          floor: string | null
          id: string
          is_default: boolean
          label: string
          landmark: string | null
          location: unknown
          updated_at: string
          user_id: string
        }
        Insert: {
          apartment?: string | null
          building?: string | null
          created_at?: string
          floor?: string | null
          id?: string
          is_default?: boolean
          label: string
          landmark?: string | null
          location: unknown
          updated_at?: string
          user_id: string
        }
        Update: {
          apartment?: string | null
          building?: string | null
          created_at?: string
          floor?: string | null
          id?: string
          is_default?: boolean
          label?: string
          landmark?: string | null
          location?: unknown
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "addresses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_locations: {
        Row: {
          courier_id: string
          heading: number | null
          id: number
          location: unknown
          order_id: string | null
          recorded_at: string
          speed: number | null
        }
        Insert: {
          courier_id: string
          heading?: number | null
          id?: never
          location: unknown
          order_id?: string | null
          recorded_at?: string
          speed?: number | null
        }
        Update: {
          courier_id?: string
          heading?: number | null
          id?: never
          location?: unknown
          order_id?: string | null
          recorded_at?: string
          speed?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "courier_locations_courier_id_fkey"
            columns: ["courier_id"]
            isOneToOne: false
            referencedRelation: "couriers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courier_locations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_offers: {
        Row: {
          courier_id: string
          created_at: string
          distance_m: number
          expires_at: string
          id: string
          order_id: string
          payout: number
          responded_at: string | null
          status: Database["public"]["Enums"]["offer_status"]
        }
        Insert: {
          courier_id: string
          created_at?: string
          distance_m: number
          expires_at: string
          id?: string
          order_id: string
          payout: number
          responded_at?: string | null
          status?: Database["public"]["Enums"]["offer_status"]
        }
        Update: {
          courier_id?: string
          created_at?: string
          distance_m?: number
          expires_at?: string
          id?: string
          order_id?: string
          payout?: number
          responded_at?: string | null
          status?: Database["public"]["Enums"]["offer_status"]
        }
        Relationships: [
          {
            foreignKeyName: "courier_offers_courier_id_fkey"
            columns: ["courier_id"]
            isOneToOne: false
            referencedRelation: "couriers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courier_offers_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      couriers: {
        Row: {
          active_order_id: string | null
          created_at: string
          id: string
          is_online: boolean
          last_location: unknown
          last_seen_at: string | null
          plate: string | null
          rating_avg: number
          rating_count: number
          status: Database["public"]["Enums"]["courier_status"]
          updated_at: string
          user_id: string
          vehicle: Database["public"]["Enums"]["vehicle_type"]
        }
        Insert: {
          active_order_id?: string | null
          created_at?: string
          id?: string
          is_online?: boolean
          last_location?: unknown
          last_seen_at?: string | null
          plate?: string | null
          rating_avg?: number
          rating_count?: number
          status?: Database["public"]["Enums"]["courier_status"]
          updated_at?: string
          user_id: string
          vehicle?: Database["public"]["Enums"]["vehicle_type"]
        }
        Update: {
          active_order_id?: string | null
          created_at?: string
          id?: string
          is_online?: boolean
          last_location?: unknown
          last_seen_at?: string | null
          plate?: string | null
          rating_avg?: number
          rating_count?: number
          status?: Database["public"]["Enums"]["courier_status"]
          updated_at?: string
          user_id?: string
          vehicle?: Database["public"]["Enums"]["vehicle_type"]
        }
        Relationships: [
          {
            foreignKeyName: "couriers_active_order_fk"
            columns: ["active_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "couriers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_categories: {
        Row: {
          id: string
          name_ar: string
          name_en: string
          restaurant_id: string
          sort: number
        }
        Insert: {
          id?: string
          name_ar: string
          name_en: string
          restaurant_id: string
          sort?: number
        }
        Update: {
          id?: string
          name_ar?: string
          name_en?: string
          restaurant_id?: string
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "menu_categories_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_items: {
        Row: {
          category_id: string
          created_at: string
          description_ar: string | null
          description_en: string | null
          id: string
          image_path: string | null
          is_available: boolean
          is_popular: boolean
          name_ar: string
          name_en: string
          price: number
          restaurant_id: string
          sort: number
          updated_at: string
        }
        Insert: {
          category_id: string
          created_at?: string
          description_ar?: string | null
          description_en?: string | null
          id?: string
          image_path?: string | null
          is_available?: boolean
          is_popular?: boolean
          name_ar: string
          name_en: string
          price: number
          restaurant_id: string
          sort?: number
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          description_ar?: string | null
          description_en?: string | null
          id?: string
          image_path?: string | null
          is_available?: boolean
          is_popular?: boolean
          name_ar?: string
          name_en?: string
          price?: number
          restaurant_id?: string
          sort?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "menu_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      opening_hours: {
        Row: {
          closes_at: string
          id: string
          opens_at: string
          restaurant_id: string
          weekday: number
        }
        Insert: {
          closes_at: string
          id?: string
          opens_at: string
          restaurant_id: string
          weekday: number
        }
        Update: {
          closes_at?: string
          id?: string
          opens_at?: string
          restaurant_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "opening_hours_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      option_groups: {
        Row: {
          id: string
          item_id: string
          max_select: number
          min_select: number
          name_ar: string
          name_en: string
        }
        Insert: {
          id?: string
          item_id: string
          max_select?: number
          min_select?: number
          name_ar: string
          name_en: string
        }
        Update: {
          id?: string
          item_id?: string
          max_select?: number
          min_select?: number
          name_ar?: string
          name_en?: string
        }
        Relationships: [
          {
            foreignKeyName: "option_groups_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
        ]
      }
      options: {
        Row: {
          group_id: string
          id: string
          name_ar: string
          name_en: string
          price_delta: number
        }
        Insert: {
          group_id: string
          id?: string
          name_ar: string
          name_en: string
          price_delta?: number
        }
        Update: {
          group_id?: string
          id?: string
          name_ar?: string
          name_en?: string
          price_delta?: number
        }
        Relationships: [
          {
            foreignKeyName: "options_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "option_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      order_events: {
        Row: {
          actor_id: string | null
          actor_role: Database["public"]["Enums"]["user_role"] | null
          created_at: string
          from_status: Database["public"]["Enums"]["order_status"] | null
          id: number
          meta: Json
          order_id: string
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Insert: {
          actor_id?: string | null
          actor_role?: Database["public"]["Enums"]["user_role"] | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: never
          meta?: Json
          order_id: string
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          actor_id?: string | null
          actor_role?: Database["public"]["Enums"]["user_role"] | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: never
          meta?: Json
          order_id?: string
          to_status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          id: string
          line_total: number
          menu_item_id: string | null
          name_snapshot: string
          names_snapshot: Json | null
          notes: string | null
          options_snapshot: Json
          order_id: string
          quantity: number
          unit_price_snapshot: number
        }
        Insert: {
          id?: string
          line_total: number
          menu_item_id?: string | null
          name_snapshot: string
          names_snapshot?: Json | null
          notes?: string | null
          options_snapshot?: Json
          order_id: string
          quantity: number
          unit_price_snapshot: number
        }
        Update: {
          id?: string
          line_total?: number
          menu_item_id?: string | null
          name_snapshot?: string
          names_snapshot?: Json | null
          notes?: string | null
          options_snapshot?: Json
          order_id?: string
          quantity?: number
          unit_price_snapshot?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_transitions: {
        Row: {
          allowed_role: Database["public"]["Enums"]["user_role"]
          from_status: Database["public"]["Enums"]["order_status"]
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Insert: {
          allowed_role: Database["public"]["Enums"]["user_role"]
          from_status: Database["public"]["Enums"]["order_status"]
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          allowed_role?: Database["public"]["Enums"]["user_role"]
          from_status?: Database["public"]["Enums"]["order_status"]
          to_status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: []
      }
      orders: {
        Row: {
          accepted_at: string | null
          address_snapshot: Json
          cancel_reason: string | null
          cancelled_at: string | null
          courier_id: string | null
          created_at: string
          customer_id: string
          delivered_at: string | null
          delivery_code: string | null
          delivery_fee: number
          discount: number
          dropoff: unknown
          eta_at: string | null
          id: string
          idempotency_key: string | null
          number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          picked_up_at: string | null
          placed_at: string
          prep_minutes: number | null
          promo_code_id: string | null
          ready_at: string | null
          restaurant_id: string
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          address_snapshot: Json
          cancel_reason?: string | null
          cancelled_at?: string | null
          courier_id?: string | null
          created_at?: string
          customer_id: string
          delivered_at?: string | null
          delivery_code: string | null
          delivery_fee: number
          discount?: number
          dropoff: unknown
          eta_at?: string | null
          id?: string
          idempotency_key?: string | null
          number?: never
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          picked_up_at?: string | null
          placed_at?: string
          prep_minutes?: number | null
          promo_code_id?: string | null
          ready_at?: string | null
          restaurant_id: string
          status?: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          address_snapshot?: Json
          cancel_reason?: string | null
          cancelled_at?: string | null
          courier_id?: string | null
          created_at?: string
          customer_id?: string
          delivered_at?: string | null
          delivery_code?: string
          delivery_fee?: number
          discount?: number
          dropoff?: unknown
          eta_at?: string | null
          id?: string
          idempotency_key?: string | null
          number?: never
          payment_method?: Database["public"]["Enums"]["payment_method"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          picked_up_at?: string | null
          placed_at?: string
          prep_minutes?: number | null
          promo_code_id?: string | null
          ready_at?: string | null
          restaurant_id?: string
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_courier_id_fkey"
            columns: ["courier_id"]
            isOneToOne: false
            referencedRelation: "couriers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_promo_code_id_fkey"
            columns: ["promo_code_id"]
            isOneToOne: false
            referencedRelation: "promo_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          order_id: string
          provider: string
          provider_ref: string | null
          raw: Json
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          order_id: string
          provider?: string
          provider_ref?: string | null
          raw?: Json
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          order_id?: string
          provider?: string
          provider_ref?: string | null
          raw?: Json
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          locale: string
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          full_name?: string | null
          id: string
          locale?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          locale?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: []
      }
      promo_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string | null
          id: string
          kind: Database["public"]["Enums"]["promo_kind"]
          max_uses: number | null
          min_subtotal: number
          per_user_limit: number
          starts_at: string
          value: number
        }
        Insert: {
          code: string
          created_at?: string
          expires_at?: string | null
          id?: string
          kind: Database["public"]["Enums"]["promo_kind"]
          max_uses?: number | null
          min_subtotal?: number
          per_user_limit?: number
          starts_at?: string
          value?: number
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["promo_kind"]
          max_uses?: number | null
          min_subtotal?: number
          per_user_limit?: number
          starts_at?: string
          value?: number
        }
        Relationships: []
      }
      ratings: {
        Row: {
          comment: string | null
          courier_stars: number | null
          created_at: string
          id: string
          order_id: string
          restaurant_stars: number
        }
        Insert: {
          comment?: string | null
          courier_stars?: number | null
          created_at?: string
          id?: string
          order_id: string
          restaurant_stars: number
        }
        Update: {
          comment?: string | null
          courier_stars?: number | null
          created_at?: string
          id?: string
          order_id?: string
          restaurant_stars?: number
        }
        Relationships: [
          {
            foreignKeyName: "ratings_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurants: {
        Row: {
          avg_prep_minutes: number
          busy_until: string | null
          cover_path: string | null
          created_at: string
          cuisine_tags: string[]
          id: string
          is_open: boolean
          location: unknown
          logo_path: string | null
          min_order: number
          name_ar: string
          name_en: string
          owner_id: string
          rating_avg: number
          rating_count: number
          slug: string
          status: Database["public"]["Enums"]["restaurant_status"]
          updated_at: string
          zone_id: string
        }
        Insert: {
          avg_prep_minutes?: number
          busy_until?: string | null
          cover_path?: string | null
          created_at?: string
          cuisine_tags?: string[]
          id?: string
          is_open?: boolean
          location: unknown
          logo_path?: string | null
          min_order?: number
          name_ar: string
          name_en: string
          owner_id: string
          rating_avg?: number
          rating_count?: number
          slug: string
          status?: Database["public"]["Enums"]["restaurant_status"]
          updated_at?: string
          zone_id: string
        }
        Update: {
          avg_prep_minutes?: number
          busy_until?: string | null
          cover_path?: string | null
          created_at?: string
          cuisine_tags?: string[]
          id?: string
          is_open?: boolean
          location?: unknown
          logo_path?: string | null
          min_order?: number
          name_ar?: string
          name_en?: string
          owner_id?: string
          rating_avg?: number
          rating_count?: number
          slug?: string
          status?: Database["public"]["Enums"]["restaurant_status"]
          updated_at?: string
          zone_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurants_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurants_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "zones"
            referencedColumns: ["id"]
          },
        ]
      }
      zones: {
        Row: {
          area: unknown
          base_delivery_fee: number
          created_at: string
          id: string
          is_active: boolean
          name_ar: string
          name_en: string
          per_km_fee: number
          slug: string
          updated_at: string
        }
        Insert: {
          area: unknown
          base_delivery_fee: number
          created_at?: string
          id?: string
          is_active?: boolean
          name_ar: string
          name_en: string
          per_km_fee: number
          slug: string
          updated_at?: string
        }
        Update: {
          area?: unknown
          base_delivery_fee?: number
          created_at?: string
          id?: string
          is_active?: boolean
          name_ar?: string
          name_en?: string
          per_km_fee?: number
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_address: {
        Args: { p_input: Json }
        Returns: {
          apartment: string | null
          building: string | null
          created_at: string
          floor: string | null
          id: string
          is_default: boolean
          label: string
          landmark: string | null
          location: unknown
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "addresses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      available_orders: { Args: never; Returns: Json }
      cancel_stale_orders: { Args: never; Returns: number }
      claim_order: { Args: { p_order_id: string }; Returns: Json }
      order_delivery_code: { Args: { p_order_id: string }; Returns: string }
      order_tracking: { Args: { p_order_id: string }; Returns: Json }
      restaurant_open_now: { Args: { p_restaurant_id: string }; Returns: boolean }
      report_location: {
        Args: { p_heading?: number; p_lat: number; p_lng: number; p_speed?: number }
        Returns: undefined
      }
      delivery_quote: {
        Args: { p_address_id: string; p_restaurant_id: string }
        Returns: Json
      }
      place_order: { Args: { p_input: Json }; Returns: Json }
      admin_set_courier_status: {
        Args: {
          p_courier_id: string
          p_status: Database["public"]["Enums"]["courier_status"]
        }
        Returns: undefined
      }
      admin_set_restaurant_status: {
        Args: {
          p_restaurant_id: string
          p_status: Database["public"]["Enums"]["restaurant_status"]
        }
        Returns: undefined
      }
      check_promo: {
        Args: { p_code: string; p_delivery_fee: number; p_subtotal: number }
        Returns: Json
      }
      rate_order: {
        Args: {
          p_comment?: string
          p_courier_stars?: number
          p_order_id: string
          p_restaurant_stars: number
        }
        Returns: undefined
      }
      transition_order: {
        Args: {
          p_order_id: string
          p_payload?: Json
          p_to: Database["public"]["Enums"]["order_status"]
        }
        Returns: {
          accepted_at: string | null
          address_snapshot: Json
          cancel_reason: string | null
          cancelled_at: string | null
          courier_id: string | null
          created_at: string
          customer_id: string
          delivered_at: string | null
          delivery_code: string | null
          delivery_fee: number
          discount: number
          dropoff: unknown
          eta_at: string | null
          id: string
          idempotency_key: string | null
          number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          picked_up_at: string | null
          placed_at: string
          prep_minutes: number | null
          promo_code_id: string | null
          ready_at: string | null
          restaurant_id: string
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      courier_status: "pending" | "approved" | "suspended"
      offer_status: "pending" | "accepted" | "declined" | "expired"
      order_status:
        | "placed"
        | "accepted"
        | "preparing"
        | "ready"
        | "picked_up"
        | "delivered"
        | "cancelled"
      payment_method: "cash" | "card" | "wallet"
      payment_status: "pending" | "paid" | "failed" | "refunded"
      promo_kind: "percent" | "fixed" | "free_delivery"
      restaurant_status: "pending" | "approved" | "suspended"
      user_role: "customer" | "partner" | "courier" | "admin"
      vehicle_type: "motorbike" | "bicycle" | "car"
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
      courier_status: ["pending", "approved", "suspended"],
      offer_status: ["pending", "accepted", "declined", "expired"],
      order_status: [
        "placed",
        "accepted",
        "preparing",
        "ready",
        "picked_up",
        "delivered",
        "cancelled",
      ],
      payment_method: ["cash", "card", "wallet"],
      payment_status: ["pending", "paid", "failed", "refunded"],
      promo_kind: ["percent", "fixed", "free_delivery"],
      restaurant_status: ["pending", "approved", "suspended"],
      user_role: ["customer", "partner", "courier", "admin"],
      vehicle_type: ["motorbike", "bicycle", "car"],
    },
  },
} as const
