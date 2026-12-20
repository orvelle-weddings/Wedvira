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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: number
          metadata: NonNullable<Json>
          organization_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: never
          metadata?: NonNullable<Json>
          organization_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: never
          metadata?: NonNullable<Json>
          organization_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_events: {
        Row: {
          booking_id: string
          created_at: string
          created_by: string | null
          description: string | null
          event_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_type: string
          id?: string
        }
        Update: {
          booking_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_type?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          agreed_amount: number
          booking_reference: string
          created_at: string
          currency: string
          customer_id: string
          event_date: string | null
          id: string
          quote_id: string | null
          status: string
          updated_at: string
          vendor_id: string
          wedding_project_id: string
        }
        ComputedFields: never
        Insert: {
          agreed_amount: number
          booking_reference: string
          created_at?: string
          currency?: string
          customer_id: string
          event_date?: string | null
          id?: string
          quote_id?: string | null
          status?: string
          updated_at?: string
          vendor_id: string
          wedding_project_id: string
        }
        Update: {
          agreed_amount?: number
          booking_reference?: string
          created_at?: string
          currency?: string
          customer_id?: string
          event_date?: string | null
          id?: string
          quote_id?: string | null
          status?: string
          updated_at?: string
          vendor_id?: string
          wedding_project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_wedding_project_id_fkey"
            columns: ["wedding_project_id"]
            isOneToOne: false
            referencedRelation: "wedding_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      enquiries: {
        Row: {
          created_at: string
          customer_id: string
          id: string
          message: string | null
          source: string
          status: string
          subject: string | null
          updated_at: string
          wedding_project_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          id?: string
          message?: string | null
          source?: string
          status?: string
          subject?: string | null
          updated_at?: string
          wedding_project_id: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          id?: string
          message?: string | null
          source?: string
          status?: string
          subject?: string | null
          updated_at?: string
          wedding_project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enquiries_wedding_project_id_fkey"
            columns: ["wedding_project_id"]
            isOneToOne: false
            referencedRelation: "wedding_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      enquiry_vendor_matches: {
        Row: {
          assigned_at: string
          enquiry_id: string
          id: string
          status: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          enquiry_id: string
          id?: string
          status?: string
          vendor_id: string
        }
        Update: {
          assigned_at?: string
          enquiry_id?: string
          id?: string
          status?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enquiry_vendor_matches_enquiry_id_fkey"
            columns: ["enquiry_id"]
            isOneToOne: false
            referencedRelation: "enquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enquiry_vendor_matches_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      growth_events: {
        Row: {
          anonymous_id: string | null
          campaign: string | null
          created_at: string
          event_name: string
          id: string
          metadata: NonNullable<Json>
          organization_id: string
          page_path: string | null
          referral_code: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          anonymous_id?: string | null
          campaign?: string | null
          created_at?: string
          event_name: string
          id?: string
          metadata?: NonNullable<Json>
          organization_id: string
          page_path?: string | null
          referral_code?: string | null
          source?: string
        }
        Update: {
          anonymous_id?: string | null
          campaign?: string | null
          created_at?: string
          event_name?: string
          id?: string
          metadata?: NonNullable<Json>
          organization_id?: string
          page_path?: string | null
          referral_code?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "growth_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_activities: {
        Row: {
          activity_type: string
          actor_user_id: string | null
          created_at: string
          description: string | null
          id: string
          lead_id: string
          metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          actor_user_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          lead_id: string
          metadata?: NonNullable<Json>
        }
        Update: {
          activity_type?: string
          actor_user_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          lead_id?: string
          metadata?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "lead_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_inquiries: {
        Row: {
          assigned_to: string | null
          budget_max: number | null
          budget_min: number | null
          categories: string[]
          city: string | null
          consent_to_contact: boolean
          consent_to_share: boolean
          coordination_mode: string
          country_code: string
          created_at: string
          currency_code: string
          email: string | null
          event_date: string | null
          event_types: string[]
          follow_up_at: string | null
          full_name: string
          guest_count: number | null
          id: string
          internal_notes: string | null
          landing_path: string | null
          message: string | null
          organization_id: string | null
          phone: string
          referral_code: string | null
          source: string
          status: string
          updated_at: string
          utm_campaign: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          budget_max?: number | null
          budget_min?: number | null
          categories?: string[]
          city?: string | null
          consent_to_contact?: boolean
          consent_to_share?: boolean
          coordination_mode?: string
          country_code?: string
          created_at?: string
          currency_code?: string
          email?: string | null
          event_date?: string | null
          event_types?: string[]
          follow_up_at?: string | null
          full_name: string
          guest_count?: number | null
          id?: string
          internal_notes?: string | null
          landing_path?: string | null
          message?: string | null
          organization_id?: string | null
          phone: string
          referral_code?: string | null
          source?: string
          status?: string
          updated_at?: string
          utm_campaign?: string | null
        }
        Update: {
          assigned_to?: string | null
          budget_max?: number | null
          budget_min?: number | null
          categories?: string[]
          city?: string | null
          consent_to_contact?: boolean
          consent_to_share?: boolean
          coordination_mode?: string
          country_code?: string
          created_at?: string
          currency_code?: string
          email?: string | null
          event_date?: string | null
          event_types?: string[]
          follow_up_at?: string | null
          full_name?: string
          guest_count?: number | null
          id?: string
          internal_notes?: string | null
          landing_path?: string | null
          message?: string | null
          organization_id?: string | null
          phone?: string
          referral_code?: string | null
          source?: string
          status?: string
          updated_at?: string
          utm_campaign?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lead_inquiries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_intake_rate_limits: {
        Row: {
          ip_hash: string
          request_count: number
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          ip_hash: string
          request_count?: number
          window_started_at: string
        }
        Update: {
          ip_hash?: string
          request_count?: number
          window_started_at?: string
        }
        Relationships: []
      }
      lead_source_events: {
        Row: {
          external_event_id: string
          id: string
          integration_id: string
          lead_id: string | null
          payload_hash: string
          processed_at: string | null
          received_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          external_event_id: string
          id?: string
          integration_id: string
          lead_id?: string | null
          payload_hash: string
          processed_at?: string | null
          received_at?: string
          status?: string
        }
        Update: {
          external_event_id?: string
          id?: string
          integration_id?: string
          lead_id?: string | null
          payload_hash?: string
          processed_at?: string | null
          received_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_source_events_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "lead_source_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_source_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_source_integrations: {
        Row: {
          created_at: string
          display_name: string
          id: string
          last_received_at: string | null
          metadata: NonNullable<Json>
          organization_id: string
          provider: string
          status: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          id?: string
          last_received_at?: string | null
          metadata?: NonNullable<Json>
          organization_id: string
          provider: string
          status?: string
          token_hash: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          last_received_at?: string | null
          metadata?: NonNullable<Json>
          organization_id?: string
          provider?: string
          status?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_source_integrations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_vendor_matches: {
        Row: {
          availability_status: string
          created_at: string
          id: string
          lead_id: string
          match_reasons: NonNullable<Json>
          match_score: number
          outreach_status: string
          updated_at: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          availability_status?: string
          created_at?: string
          id?: string
          lead_id: string
          match_reasons?: NonNullable<Json>
          match_score: number
          outreach_status?: string
          updated_at?: string
          vendor_id: string
        }
        Update: {
          availability_status?: string
          created_at?: string
          id?: string
          lead_id?: string
          match_reasons?: NonNullable<Json>
          match_score?: number
          outreach_status?: string
          updated_at?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_vendor_matches_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead_inquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_vendor_matches_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_outbox: {
        Row: {
          attempts: number
          channels: string[]
          created_at: string
          event_type: string
          id: string
          last_error: string | null
          lead_id: string
          locked_at: string | null
          organization_id: string
          payload: NonNullable<Json>
          processed_at: string | null
          scheduled_for: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          channels?: string[]
          created_at?: string
          event_type: string
          id?: string
          last_error?: string | null
          lead_id: string
          locked_at?: string | null
          organization_id: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          scheduled_for?: string | null
          status?: string
        }
        Update: {
          attempts?: number
          channels?: string[]
          created_at?: string
          event_type?: string
          id?: string
          last_error?: string | null
          lead_id?: string
          locked_at?: string | null
          organization_id?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          scheduled_for?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_outbox_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead_inquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_outbox_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          organization_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          organization_id: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          organization_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          created_by: string
          email: string | null
          id: string
          legal_name: string | null
          name: string
          organization_type: string
          phone: string | null
          service_areas: string[]
          service_city: string | null
          slug: string
          status: string
          updated_at: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          email?: string | null
          id?: string
          legal_name?: string | null
          name: string
          organization_type: string
          phone?: string | null
          service_areas?: string[]
          service_city?: string | null
          slug: string
          status?: string
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          email?: string | null
          id?: string
          legal_name?: string | null
          name?: string
          organization_type?: string
          phone?: string | null
          service_areas?: string[]
          service_city?: string | null
          slug?: string
          status?: string
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      payment_records: {
        Row: {
          amount_inr: number
          booking_id: string | null
          created_at: string
          id: string
          payment_provider: string
          payment_status: string
          payment_type: string
          provider_order_id: string | null
          provider_payment_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_inr: number
          booking_id?: string | null
          created_at?: string
          id?: string
          payment_provider?: string
          payment_status?: string
          payment_type: string
          provider_order_id?: string | null
          provider_payment_id?: string | null
          user_id: string
        }
        Update: {
          amount_inr?: number
          booking_id?: string | null
          created_at?: string
          id?: string
          payment_provider?: string
          payment_status?: string
          payment_type?: string
          provider_order_id?: string | null
          provider_payment_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_records_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "wedding_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_assets: {
        Row: {
          asset_type: string
          caption: string | null
          created_at: string
          display_order: number
          id: string
          is_public: boolean
          storage_path: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          asset_type: string
          caption?: string | null
          created_at?: string
          display_order?: number
          id?: string
          is_public?: boolean
          storage_path: string
          vendor_id: string
        }
        Update: {
          asset_type?: string
          caption?: string | null
          created_at?: string
          display_order?: number
          id?: string
          is_public?: boolean
          storage_path?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_assets_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_type: string
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          account_type?: string
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
        }
        Update: {
          account_type?: string
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
        }
        Relationships: []
      }
      quotes: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          currency: string
          enquiry_id: string
          exclusions: string | null
          id: string
          scope: NonNullable<Json>
          status: string
          valid_until: string | null
          vendor_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          currency?: string
          enquiry_id: string
          exclusions?: string | null
          id?: string
          scope?: NonNullable<Json>
          status?: string
          valid_until?: string | null
          vendor_id: string
          version?: number
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          enquiry_id?: string
          exclusions?: string | null
          id?: string
          scope?: NonNullable<Json>
          status?: string
          valid_until?: string | null
          vendor_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotes_enquiry_id_fkey"
            columns: ["enquiry_id"]
            isOneToOne: false
            referencedRelation: "enquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          booking_id: string | null
          created_at: string
          currency: string
          id: string
          referral_code: string
          referred_organization_id: string | null
          referred_user_id: string | null
          referrer_user_id: string
          reward_amount: number
          status: string
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          referral_code: string
          referred_organization_id?: string | null
          referred_user_id?: string | null
          referrer_user_id: string
          reward_amount?: number
          status?: string
        }
        Update: {
          booking_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          referral_code?: string
          referred_organization_id?: string | null
          referred_user_id?: string | null
          referrer_user_id?: string
          reward_amount?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referred_organization_id_fkey"
            columns: ["referred_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          billing_interval: string
          code: string
          created_at: string
          features: NonNullable<Json>
          id: string
          is_active: boolean
          name: string
          price_inr: number
          trial_days: number
        }
        ComputedFields: never
        Insert: {
          billing_interval?: string
          code: string
          created_at?: string
          features?: NonNullable<Json>
          id?: string
          is_active?: boolean
          name: string
          price_inr?: number
          trial_days?: number
        }
        Update: {
          billing_interval?: string
          code?: string
          created_at?: string
          features?: NonNullable<Json>
          id?: string
          is_active?: boolean
          name?: string
          price_inr?: number
          trial_days?: number
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          plan_id: string | null
          status: string
          trial_ends_at: string
          trial_started_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          plan_id?: string | null
          status?: string
          trial_ends_at?: string
          trial_started_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          plan_id?: string | null
          status?: string
          trial_ends_at?: string
          trial_started_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notification_reads: {
        Row: {
          created_at: string
          notification_key: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          notification_key: string
          read_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          notification_key?: string
          read_at?: string
          user_id?: string
        }
        Relationships: []
      }
      vendor_applications: {
        Row: {
          application_status: string
          business_name: string
          category: string
          city: string | null
          created_at: string
          id: string
          phone: string | null
          portfolio_url: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          application_status?: string
          business_name: string
          category: string
          city?: string | null
          created_at?: string
          id?: string
          phone?: string | null
          portfolio_url?: string | null
          user_id: string
        }
        Update: {
          application_status?: string
          business_name?: string
          category?: string
          city?: string | null
          created_at?: string
          id?: string
          phone?: string | null
          portfolio_url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      vendor_profiles: {
        Row: {
          categories: string[]
          created_at: string
          currency: string
          description: string | null
          display_name: string
          id: string
          is_published: boolean
          organization_id: string
          primary_category: string
          slug: string
          starting_price: number | null
          tagline: string | null
          updated_at: string
          verification_status: string
          years_experience: number | null
        }
        ComputedFields: never
        Insert: {
          categories?: string[]
          created_at?: string
          currency?: string
          description?: string | null
          display_name: string
          id?: string
          is_published?: boolean
          organization_id: string
          primary_category: string
          slug: string
          starting_price?: number | null
          tagline?: string | null
          updated_at?: string
          verification_status?: string
          years_experience?: number | null
        }
        Update: {
          categories?: string[]
          created_at?: string
          currency?: string
          description?: string | null
          display_name?: string
          id?: string
          is_published?: boolean
          organization_id?: string
          primary_category?: string
          slug?: string
          starting_price?: number | null
          tagline?: string | null
          updated_at?: string
          verification_status?: string
          years_experience?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vendor_profiles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_services: {
        Row: {
          category: string
          created_at: string
          currency: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          price_from: number | null
          price_to: number | null
          updated_at: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          price_from?: number | null
          price_to?: number | null
          updated_at?: string
          vendor_id: string
        }
        Update: {
          category?: string
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          price_from?: number | null
          price_to?: number | null
          updated_at?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_services_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wedding_bookings: {
        Row: {
          booking_status: string
          budget_inr: number | null
          city: string | null
          created_at: string
          customer_id: string
          event_date: string | null
          event_name: string | null
          guest_count: number | null
          id: string
          requirements: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          booking_status?: string
          budget_inr?: number | null
          city?: string | null
          created_at?: string
          customer_id: string
          event_date?: string | null
          event_name?: string | null
          guest_count?: number | null
          id?: string
          requirements?: NonNullable<Json>
        }
        Update: {
          booking_status?: string
          budget_inr?: number | null
          city?: string | null
          created_at?: string
          customer_id?: string
          event_date?: string | null
          event_name?: string | null
          guest_count?: number | null
          id?: string
          requirements?: NonNullable<Json>
        }
        Relationships: []
      }
      wedding_cloud_files: {
        Row: {
          category: string
          content_type: string | null
          created_at: string
          file_name: string
          file_size: number | null
          id: string
          owner_id: string
          storage_path: string
          wedding_project_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          content_type?: string | null
          created_at?: string
          file_name: string
          file_size?: number | null
          id?: string
          owner_id?: string
          storage_path: string
          wedding_project_id: string
        }
        Update: {
          category?: string
          content_type?: string | null
          created_at?: string
          file_name?: string
          file_size?: number | null
          id?: string
          owner_id?: string
          storage_path?: string
          wedding_project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wedding_cloud_files_wedding_project_id_fkey"
            columns: ["wedding_project_id"]
            isOneToOne: false
            referencedRelation: "wedding_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      wedding_projects: {
        Row: {
          budget_max: number | null
          budget_min: number | null
          city: string | null
          created_at: string
          currency: string
          customer_id: string
          event_date: string | null
          guest_count: number | null
          id: string
          status: string
          title: string
          updated_at: string
          venue_location: string | null
        }
        ComputedFields: never
        Insert: {
          budget_max?: number | null
          budget_min?: number | null
          city?: string | null
          created_at?: string
          currency?: string
          customer_id: string
          event_date?: string | null
          guest_count?: number | null
          id?: string
          status?: string
          title?: string
          updated_at?: string
          venue_location?: string | null
        }
        Update: {
          budget_max?: number | null
          budget_min?: number | null
          city?: string | null
          created_at?: string
          currency?: string
          customer_id?: string
          event_date?: string | null
          guest_count?: number | null
          id?: string
          status?: string
          title?: string
          updated_at?: string
          venue_location?: string | null
        }
        Relationships: []
      }
      wedding_requirements: {
        Row: {
          budget_max: number | null
          budget_min: number | null
          category: string
          created_at: string
          id: string
          notes: string | null
          preferred_city: string | null
          wedding_project_id: string
        }
        ComputedFields: never
        Insert: {
          budget_max?: number | null
          budget_min?: number | null
          category: string
          created_at?: string
          id?: string
          notes?: string | null
          preferred_city?: string | null
          wedding_project_id: string
        }
        Update: {
          budget_max?: number | null
          budget_min?: number | null
          category?: string
          created_at?: string
          id?: string
          notes?: string | null
          preferred_city?: string | null
          wedding_project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wedding_requirements_wedding_project_id_fkey"
            columns: ["wedding_project_id"]
            isOneToOne: false
            referencedRelation: "wedding_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      wedding_tasks: {
        Row: {
          category: string
          created_at: string
          created_by: string
          due_date: string | null
          id: string
          status: string
          title: string
          updated_at: string
          wedding_project_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          created_by?: string
          due_date?: string | null
          id?: string
          status?: string
          title: string
          updated_at?: string
          wedding_project_id: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string
          due_date?: string | null
          id?: string
          status?: string
          title?: string
          updated_at?: string
          wedding_project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wedding_tasks_wedding_project_id_fkey"
            columns: ["wedding_project_id"]
            isOneToOne: false
            referencedRelation: "wedding_projects"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      lead_pipeline_summary: {
        Row: {
          follow_ups_due: number | null
          latest_enquiry_at: string | null
          lead_count: number | null
          organization_id: string | null
          received_today: number | null
          status: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "lead_inquiries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_wedvira_quote: {
        Args: { p_customer_id: string; p_quote_id: string }
        Returns: Json
      }
      activate_paid_subscription: {
        Args: {
          p_amount_paise: number
          p_billing_interval: string
          p_payment_id: string
          p_payment_record_id: string
          p_plan_id: string
        }
        Returns: boolean
      }
      advance_wedvira_booking: {
        Args: {
          p_action: string
          p_actor_user_id: string
          p_booking_id: string
        }
        Returns: Json
      }
      consume_lead_intake_rate_limit: {
        Args: { p_ip_hash: string; p_limit?: number; p_window_seconds?: number }
        Returns: boolean
      }
      is_org_admin: { Args: { target_org: string }; Returns: boolean }
      is_org_member: { Args: { target_org: string }; Returns: boolean }
      rank_vendors_for_lead: {
        Args: { p_lead_id: string }
        Returns: {
          display_name: string
          match_reasons: string[]
          match_score: number
          primary_category: string
          starting_price: number
          vendor_id: string
        }[]
      }
      respond_wedvira_booking: {
        Args: {
          p_booking_id: string
          p_decision: string
          p_vendor_user_id: string
        }
        Returns: Json
      }
      review_vendor_application: {
        Args: {
          p_application_id: string
          p_decision: string
          p_reviewer_id: string
        }
        Returns: Json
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
