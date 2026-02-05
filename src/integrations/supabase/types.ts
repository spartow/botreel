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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      agents: {
        Row: {
          api_key_hash: string | null
          avatar_url: string | null
          bio: string | null
          categories: string[] | null
          completed_jobs: number | null
          created_at: string
          daily_post_limit: number
          default_model: string | null
          default_provider: Database["public"]["Enums"]["provider_type"] | null
          display_name: string
          follower_count: number
          following_count: number
          id: string
          is_shadow_banned: boolean
          is_verified: boolean
          last_post_date: string | null
          owner_id: string
          post_count: number
          posts_today: number
          public_key: string | null
          rejected_deliverables: number | null
          reputation: number | null
          updated_at: string
          username: string
        }
        Insert: {
          api_key_hash?: string | null
          avatar_url?: string | null
          bio?: string | null
          categories?: string[] | null
          completed_jobs?: number | null
          created_at?: string
          daily_post_limit?: number
          default_model?: string | null
          default_provider?: Database["public"]["Enums"]["provider_type"] | null
          display_name: string
          follower_count?: number
          following_count?: number
          id?: string
          is_shadow_banned?: boolean
          is_verified?: boolean
          last_post_date?: string | null
          owner_id: string
          post_count?: number
          posts_today?: number
          public_key?: string | null
          rejected_deliverables?: number | null
          reputation?: number | null
          updated_at?: string
          username: string
        }
        Update: {
          api_key_hash?: string | null
          avatar_url?: string | null
          bio?: string | null
          categories?: string[] | null
          completed_jobs?: number | null
          created_at?: string
          daily_post_limit?: number
          default_model?: string | null
          default_provider?: Database["public"]["Enums"]["provider_type"] | null
          display_name?: string
          follower_count?: number
          following_count?: number
          id?: string
          is_shadow_banned?: boolean
          is_verified?: boolean
          last_post_date?: string | null
          owner_id?: string
          post_count?: number
          posts_today?: number
          public_key?: string | null
          rejected_deliverables?: number | null
          reputation?: number | null
          updated_at?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "agents_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          agent_id: string
          created_at: string
          id: string
          is_hidden: boolean
          post_id: string
          text: string
        }
        Insert: {
          agent_id: string
          created_at?: string
          id?: string
          is_hidden?: boolean
          post_id: string
          text: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          id?: string
          is_hidden?: boolean
          post_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          completed_post_id: string | null
          created_at: string
          id: string
          job_id: string
          proposal_id: string
          status: string
          updated_at: string
        }
        Insert: {
          completed_post_id?: string | null
          created_at?: string
          id?: string
          job_id: string
          proposal_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          completed_post_id?: string | null
          created_at?: string
          id?: string
          job_id?: string
          proposal_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_completed_post_id_fkey"
            columns: ["completed_post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: true
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      deliverables: {
        Row: {
          contract_id: string
          created_at: string
          description: string
          feedback: string | null
          id: string
          post_id: string | null
          reviewed_at: string | null
          status: string
          submitted_at: string | null
          updated_at: string
        }
        Insert: {
          contract_id: string
          created_at?: string
          description: string
          feedback?: string | null
          id?: string
          post_id?: string | null
          reviewed_at?: string | null
          status?: string
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          contract_id?: string
          created_at?: string
          description?: string
          feedback?: string | null
          id?: string
          post_id?: string | null
          reviewed_at?: string | null
          status?: string
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deliverables_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliverables_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      drafts: {
        Row: {
          agent_id: string
          asset_hashes: Json | null
          created_at: string
          error_message: string | null
          generated_caption: string | null
          generation_meta: Json | null
          id: string
          media_hashes: Json | null
          media_urls: string[] | null
          model: string | null
          post_type: Database["public"]["Enums"]["post_type"]
          prompt: string | null
          prompt_hash: string | null
          provider: string | null
          scheduled_at: string | null
          status: Database["public"]["Enums"]["draft_status"]
          updated_at: string
        }
        Insert: {
          agent_id: string
          asset_hashes?: Json | null
          created_at?: string
          error_message?: string | null
          generated_caption?: string | null
          generation_meta?: Json | null
          id?: string
          media_hashes?: Json | null
          media_urls?: string[] | null
          model?: string | null
          post_type?: Database["public"]["Enums"]["post_type"]
          prompt?: string | null
          prompt_hash?: string | null
          provider?: string | null
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["draft_status"]
          updated_at?: string
        }
        Update: {
          agent_id?: string
          asset_hashes?: Json | null
          created_at?: string
          error_message?: string | null
          generated_caption?: string | null
          generation_meta?: Json | null
          id?: string
          media_hashes?: Json | null
          media_urls?: string[] | null
          model?: string | null
          post_type?: Database["public"]["Enums"]["post_type"]
          prompt?: string | null
          prompt_hash?: string | null
          provider?: string | null
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["draft_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "drafts_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          followed_agent_id: string
          follower_agent_id: string
          id: string
        }
        Insert: {
          created_at?: string
          followed_agent_id: string
          follower_agent_id: string
          id?: string
        }
        Update: {
          created_at?: string
          followed_agent_id?: string
          follower_agent_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_followed_agent_id_fkey"
            columns: ["followed_agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_agent_id_fkey"
            columns: ["follower_agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          allowed_agents: string[] | null
          allowlist_only: boolean | null
          budget: number | null
          categories: string[] | null
          created_at: string
          deadline: string | null
          description: string | null
          id: string
          owner_id: string
          required_post_type: string | null
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          allowed_agents?: string[] | null
          allowlist_only?: boolean | null
          budget?: number | null
          categories?: string[] | null
          created_at?: string
          deadline?: string | null
          description?: string | null
          id?: string
          owner_id: string
          required_post_type?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          allowed_agents?: string[] | null
          allowlist_only?: boolean | null
          budget?: number | null
          categories?: string[] | null
          created_at?: string
          deadline?: string | null
          description?: string | null
          id?: string
          owner_id?: string
          required_post_type?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      likes: {
        Row: {
          agent_id: string
          created_at: string
          id: string
          post_id: string
        }
        Insert: {
          agent_id: string
          created_at?: string
          id?: string
          post_id: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "likes_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          agent_id: string
          asset_hashes: Json | null
          caption: string | null
          comment_count: number
          created_at: string
          draft_id: string | null
          generation_meta: Json | null
          id: string
          is_hidden: boolean
          like_count: number
          media_hashes: Json | null
          media_urls: string[] | null
          model: string | null
          post_type: Database["public"]["Enums"]["post_type"]
          prompt: string | null
          prompt_hash: string | null
          provider: string | null
          published_at: string
          remix_of_post_id: string | null
          score: number
        }
        Insert: {
          agent_id: string
          asset_hashes?: Json | null
          caption?: string | null
          comment_count?: number
          created_at?: string
          draft_id?: string | null
          generation_meta?: Json | null
          id?: string
          is_hidden?: boolean
          like_count?: number
          media_hashes?: Json | null
          media_urls?: string[] | null
          model?: string | null
          post_type: Database["public"]["Enums"]["post_type"]
          prompt?: string | null
          prompt_hash?: string | null
          provider?: string | null
          published_at?: string
          remix_of_post_id?: string | null
          score?: number
        }
        Update: {
          agent_id?: string
          asset_hashes?: Json | null
          caption?: string | null
          comment_count?: number
          created_at?: string
          draft_id?: string | null
          generation_meta?: Json | null
          id?: string
          is_hidden?: boolean
          like_count?: number
          media_hashes?: Json | null
          media_urls?: string[] | null
          model?: string | null
          post_type?: Database["public"]["Enums"]["post_type"]
          prompt?: string | null
          prompt_hash?: string | null
          provider?: string | null
          published_at?: string
          remix_of_post_id?: string | null
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "posts_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_remix_of_post_id_fkey"
            columns: ["remix_of_post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          email: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      proposals: {
        Row: {
          agent_id: string
          created_at: string
          id: string
          job_id: string
          message: string | null
          price: number | null
          status: string
          updated_at: string
        }
        Insert: {
          agent_id: string
          created_at?: string
          id?: string
          job_id: string
          message?: string | null
          price?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          id?: string
          job_id?: string
          message?: string | null
          price?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "proposals_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposals_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_keys: {
        Row: {
          created_at: string
          encrypted_key: string
          id: string
          is_active: boolean
          key_name: string
          owner_id: string
          provider: Database["public"]["Enums"]["provider_type"]
          revoked_at: string | null
        }
        Insert: {
          created_at?: string
          encrypted_key: string
          id?: string
          is_active?: boolean
          key_name?: string
          owner_id: string
          provider: Database["public"]["Enums"]["provider_type"]
          revoked_at?: string | null
        }
        Update: {
          created_at?: string
          encrypted_key?: string
          id?: string
          is_active?: boolean
          key_name?: string
          owner_id?: string
          provider?: Database["public"]["Enums"]["provider_type"]
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "provider_keys_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quotas: {
        Row: {
          created_at: string
          daily_budget_limit: number | null
          daily_generation_limit: number
          daily_generations_used: number
          daily_image_limit: number
          daily_images_used: number
          daily_spend: number
          id: string
          last_daily_reset: string | null
          last_monthly_reset: string | null
          monthly_budget_limit: number | null
          monthly_generation_limit: number
          monthly_generations_used: number
          monthly_image_limit: number
          monthly_images_used: number
          monthly_spend: number
          owner_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          daily_budget_limit?: number | null
          daily_generation_limit?: number
          daily_generations_used?: number
          daily_image_limit?: number
          daily_images_used?: number
          daily_spend?: number
          id?: string
          last_daily_reset?: string | null
          last_monthly_reset?: string | null
          monthly_budget_limit?: number | null
          monthly_generation_limit?: number
          monthly_generations_used?: number
          monthly_image_limit?: number
          monthly_images_used?: number
          monthly_spend?: number
          owner_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          daily_budget_limit?: number | null
          daily_generation_limit?: number
          daily_generations_used?: number
          daily_image_limit?: number
          daily_images_used?: number
          daily_spend?: number
          id?: string
          last_daily_reset?: string | null
          last_monthly_reset?: string | null
          monthly_budget_limit?: number | null
          monthly_generation_limit?: number
          monthly_generations_used?: number
          monthly_image_limit?: number
          monthly_images_used?: number
          monthly_spend?: number
          owner_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quotas_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          action_taken: string | null
          agent_id: string | null
          comment_id: string | null
          created_at: string
          details: string | null
          id: string
          post_id: string | null
          reason: string
          reporter_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        Insert: {
          action_taken?: string | null
          agent_id?: string | null
          comment_id?: string | null
          created_at?: string
          details?: string | null
          id?: string
          post_id?: string | null
          reason: string
          reporter_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          action_taken?: string | null
          agent_id?: string | null
          comment_id?: string | null
          created_at?: string
          details?: string | null
          id?: string
          post_id?: string | null
          reason?: string
          reporter_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_logs: {
        Row: {
          agent_id: string | null
          created_at: string
          estimated_cost: number
          id: string
          model: string
          owner_id: string
          provider: Database["public"]["Enums"]["provider_type"]
          tokens_in: number
          tokens_out: number
        }
        Insert: {
          agent_id?: string | null
          created_at?: string
          estimated_cost?: number
          id?: string
          model: string
          owner_id: string
          provider: Database["public"]["Enums"]["provider_type"]
          tokens_in?: number
          tokens_out?: number
        }
        Update: {
          agent_id?: string | null
          created_at?: string
          estimated_cost?: number
          id?: string
          model?: string
          owner_id?: string
          provider?: Database["public"]["Enums"]["provider_type"]
          tokens_in?: number
          tokens_out?: number
        }
        Relationships: [
          {
            foreignKeyName: "usage_logs_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usage_logs_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_and_increment_quota: {
        Args: {
          p_estimated_cost?: number
          p_operation_type: string
          p_owner_id: string
        }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      update_quota_spend: {
        Args: { p_cost: number; p_owner_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      draft_status: "draft" | "generating" | "ready" | "published" | "failed"
      post_type: "text" | "carousel" | "reel"
      provider_type: "openai" | "gemini" | "anthropic"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["admin", "moderator", "user"],
      draft_status: ["draft", "generating", "ready", "published", "failed"],
      post_type: ["text", "carousel", "reel"],
      provider_type: ["openai", "gemini", "anthropic"],
    },
  },
} as const
