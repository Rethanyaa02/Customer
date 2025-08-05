export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instanciate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "12.2.3 (519615d)"
  }
  public: {
    Tables: {
      contact_interactions: {
        Row: {
          contact_id: string | null
          content: string | null
          created_at: string
          id: string
          interaction_type: string
          metadata: Json | null
          status: string | null
          subject: string | null
          thread_id: string | null
          updated_at: string
          workspace_id: string
        }
        Insert: {
          contact_id?: string | null
          content?: string | null
          created_at?: string
          id?: string
          interaction_type: string
          metadata?: Json | null
          status?: string | null
          subject?: string | null
          thread_id?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          contact_id?: string | null
          content?: string | null
          created_at?: string
          id?: string
          interaction_type?: string
          metadata?: Json | null
          status?: string | null
          subject?: string | null
          thread_id?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_interactions_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_interactions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      contacts: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          external_id: string | null
          id: string
          metadata: Json | null
          name: string
          phone: string | null
          status: string | null
          tags: string[] | null
          updated_at: string
          workspace_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          external_id?: string | null
          id?: string
          metadata?: Json | null
          name: string
          phone?: string | null
          status?: string | null
          tags?: string[] | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          external_id?: string | null
          id?: string
          metadata?: Json | null
          name?: string
          phone?: string | null
          status?: string | null
          tags?: string[] | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contacts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_auto_close_settings: {
        Row: {
          auto_close_duration: number
          auto_close_enabled: boolean
          channel_type: string
          created_at: string
          id: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          auto_close_duration: number
          auto_close_enabled?: boolean
          channel_type: string
          created_at?: string
          id?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          auto_close_duration?: number
          auto_close_enabled?: boolean
          channel_type?: string
          created_at?: string
          id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: []
      }
      knowledge_base_documents: {
        Row: {
          created_at: string
          file_size: number | null
          file_type: string
          id: string
          name: string
          openai_file_id: string | null
          status: string
          updated_at: string
          upload_date: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          file_size?: number | null
          file_type: string
          id?: string
          name: string
          openai_file_id?: string | null
          status?: string
          updated_at?: string
          upload_date?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          file_size?: number | null
          file_type?: string
          id?: string
          name?: string
          openai_file_id?: string | null
          status?: string
          updated_at?: string
          upload_date?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_base_documents_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_threads: {
        Row: {
          contact_id: string | null
          created_at: string
          id: string
          is_anonymous: boolean | null
          session_id: string | null
          thread_id: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          contact_id?: string | null
          created_at?: string
          id?: string
          is_anonymous?: boolean | null
          session_id?: string | null
          thread_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          contact_id?: string | null
          created_at?: string
          id?: string
          is_anonymous?: boolean | null
          session_id?: string | null
          thread_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_threads_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_threads_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      widget_configurations: {
        Row: {
          assistant_name: string
          bubble_color: string
          created_at: string
          id: string
          opening_message: string
          position: string
          profile_image_url: string | null
          require_user_identification: boolean
          updated_at: string
          window_size: string
          workspace_id: string
        }
        Insert: {
          assistant_name?: string
          bubble_color?: string
          created_at?: string
          id?: string
          opening_message?: string
          position?: string
          profile_image_url?: string | null
          require_user_identification?: boolean
          updated_at?: string
          window_size?: string
          workspace_id: string
        }
        Update: {
          assistant_name?: string
          bubble_color?: string
          created_at?: string
          id?: string
          opening_message?: string
          position?: string
          profile_image_url?: string | null
          require_user_identification?: boolean
          updated_at?: string
          window_size?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "widget_configurations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_executions: {
        Row: {
          completed_at: string | null
          contact_interaction_id: string | null
          created_at: string
          id: string
          result: Json | null
          status: string
          workflow_id: string
        }
        Insert: {
          completed_at?: string | null
          contact_interaction_id?: string | null
          created_at?: string
          id?: string
          result?: Json | null
          status?: string
          workflow_id: string
        }
        Update: {
          completed_at?: string | null
          contact_interaction_id?: string | null
          created_at?: string
          id?: string
          result?: Json | null
          status?: string
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_executions_contact_interaction_id_fkey"
            columns: ["contact_interaction_id"]
            isOneToOne: false
            referencedRelation: "contact_interactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_executions_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_steps: {
        Row: {
          configuration: Json
          created_at: string
          id: string
          step_order: number
          step_type: string
          workflow_id: string
        }
        Insert: {
          configuration?: Json
          created_at?: string
          id?: string
          step_order: number
          step_type: string
          workflow_id: string
        }
        Update: {
          configuration?: Json
          created_at?: string
          id?: string
          step_order?: number
          step_type?: string
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_steps_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      workflows: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: []
      }
      workspace_email_configs: {
        Row: {
          auto_reply_delay_minutes: number
          auto_reply_enabled: boolean
          cloudmailin_address: string
          created_at: string
          id: string
          support_email: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          auto_reply_delay_minutes?: number
          auto_reply_enabled?: boolean
          cloudmailin_address?: string
          created_at?: string
          id?: string
          support_email: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          auto_reply_delay_minutes?: number
          auto_reply_enabled?: boolean
          cloudmailin_address?: string
          created_at?: string
          id?: string
          support_email?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: []
      }
      workspace_email_sending_configs: {
        Row: {
          created_at: string
          domain_status: string | null
          id: string
          resend_domain_id: string | null
          sender_verified: boolean | null
          sending_domain: string
          sending_email: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          domain_status?: string | null
          id?: string
          resend_domain_id?: string | null
          sender_verified?: boolean | null
          sending_domain: string
          sending_email: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          domain_status?: string | null
          id?: string
          resend_domain_id?: string | null
          sender_verified?: boolean | null
          sending_domain?: string
          sending_email?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_email_sending_configs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_imap_smtp_configs: {
        Row: {
          auto_close_duration: number
          auto_close_enabled: boolean
          auto_reply_delay_minutes: number
          auto_reply_enabled: boolean
          created_at: string
          id: string
          imap_host: string
          imap_port: number
          password: string
          sender_email: string
          sender_name: string
          smtp_host: string
          smtp_port: number
          updated_at: string
          username: string
          workspace_id: string
        }
        Insert: {
          auto_close_duration?: number
          auto_close_enabled?: boolean
          auto_reply_delay_minutes?: number
          auto_reply_enabled?: boolean
          created_at?: string
          id?: string
          imap_host: string
          imap_port?: number
          password: string
          sender_email: string
          sender_name: string
          smtp_host: string
          smtp_port?: number
          updated_at?: string
          username: string
          workspace_id: string
        }
        Update: {
          auto_close_duration?: number
          auto_close_enabled?: boolean
          auto_reply_delay_minutes?: number
          auto_reply_enabled?: boolean
          created_at?: string
          id?: string
          imap_host?: string
          imap_port?: number
          password?: string
          sender_email?: string
          sender_name?: string
          smtp_host?: string
          smtp_port?: number
          updated_at?: string
          username?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_imap_smtp_configs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_at: string
          invited_by: string
          role: Database["public"]["Enums"]["workspace_role"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_at?: string
          invited_by: string
          role?: Database["public"]["Enums"]["workspace_role"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_at?: string
          invited_by?: string
          role?: Database["public"]["Enums"]["workspace_role"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_invitations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          created_at: string
          id: string
          invited_at: string | null
          invited_by: string | null
          joined_at: string | null
          role: Database["public"]["Enums"]["workspace_role"]
          user_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          invited_at?: string | null
          invited_by?: string | null
          joined_at?: string | null
          role?: Database["public"]["Enums"]["workspace_role"]
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_at?: string | null
          invited_by?: string | null
          joined_at?: string | null
          role?: Database["public"]["Enums"]["workspace_role"]
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_whatsapp_configs: {
        Row: {
          access_token: string
          created_at: string
          id: string
          phone_number_id: string
          status: string
          updated_at: string
          webhook_verify_token: string
          workspace_id: string
        }
        Insert: {
          access_token: string
          created_at?: string
          id?: string
          phone_number_id: string
          status?: string
          updated_at?: string
          webhook_verify_token?: string
          workspace_id: string
        }
        Update: {
          access_token?: string
          created_at?: string
          id?: string
          phone_number_id?: string
          status?: string
          updated_at?: string
          webhook_verify_token?: string
          workspace_id?: string
        }
        Relationships: []
      }
      workspaces: {
        Row: {
          ai_agent_config: Json | null
          assistant_id: string | null
          created_at: string
          credits: number | null
          id: string
          name: string
          owner_id: string
          subscription_end: string | null
          subscription_plan: string | null
          updated_at: string
          vector_store_id: string | null
        }
        Insert: {
          ai_agent_config?: Json | null
          assistant_id?: string | null
          created_at?: string
          credits?: number | null
          id?: string
          name: string
          owner_id: string
          subscription_end?: string | null
          subscription_plan?: string | null
          updated_at?: string
          vector_store_id?: string | null
        }
        Update: {
          ai_agent_config?: Json | null
          assistant_id?: string | null
          created_at?: string
          credits?: number | null
          id?: string
          name?: string
          owner_id?: string
          subscription_end?: string | null
          subscription_plan?: string | null
          updated_at?: string
          vector_store_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_default_escalation_workflow: {
        Args: { workspace_id_param: string }
        Returns: string
      }
      is_workspace_admin: {
        Args: { workspace_id_param: string; user_id_param: string }
        Returns: boolean
      }
      is_workspace_member: {
        Args: { workspace_id_param: string; user_id_param: string }
        Returns: boolean
      }
      needs_auto_reply: {
        Args: { interaction_id: string; delay_minutes: number }
        Returns: boolean
      }
    }
    Enums: {
      workspace_role: "admin" | "agent" | "viewer"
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
      workspace_role: ["admin", "agent", "viewer"],
    },
  },
} as const
