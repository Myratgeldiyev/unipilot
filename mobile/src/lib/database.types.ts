// Generated from the Supabase schema (supabase gen types). Do not edit by hand.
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
      ai_actions: {
        Row: {
          conversation_id: string | null
          created_at: string
          id: string
          message_id: string | null
          operation: Database["public"]["Enums"]["ai_action_operation"]
          payload: Json
          previous: Json | null
          record_id: string | null
          resolved_at: string | null
          status: Database["public"]["Enums"]["ai_action_status"]
          summary: string
          table_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          message_id?: string | null
          operation: Database["public"]["Enums"]["ai_action_operation"]
          payload?: Json
          previous?: Json | null
          record_id?: string | null
          resolved_at?: string | null
          status: Database["public"]["Enums"]["ai_action_status"]
          summary: string
          table_name: string
          user_id?: string
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          message_id?: string | null
          operation?: Database["public"]["Enums"]["ai_action_operation"]
          payload?: Json
          previous?: Json | null
          record_id?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["ai_action_status"]
          summary?: string
          table_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_actions_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_actions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_memories: {
        Row: {
          content: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [

        ]
      }
      ai_usage: {
        Row: {
          cost_usd: number
          created_at: string
          feature: string
          id: string
          input_tokens: number
          model: string
          output_tokens: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cost_usd?: number
          created_at?: string
          feature: string
          id?: string
          input_tokens?: number
          model: string
          output_tokens?: number
          user_id?: string
        }
        Update: {
          cost_usd?: number
          created_at?: string
          feature?: string
          id?: string
          input_tokens?: number
          model?: string
          output_tokens?: number
          user_id?: string
        }
        Relationships: [

        ]
      }
      assessments: {
        Row: {
          component_id: string | null
          course_id: string
          created_at: string
          due_at: string | null
          id: string
          kind: Database["public"]["Enums"]["assessment_kind"]
          location: string | null
          max_score: number
          replaces_assessment_id: string | null
          score: number | null
          submitted: boolean
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          component_id?: string | null
          course_id: string
          created_at?: string
          due_at?: string | null
          id?: string
          kind: Database["public"]["Enums"]["assessment_kind"]
          location?: string | null
          max_score?: number
          replaces_assessment_id?: string | null
          score?: number | null
          submitted?: boolean
          title: string
          user_id: string
        }
        Update: {
          component_id?: string | null
          course_id?: string
          created_at?: string
          due_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["assessment_kind"]
          location?: string | null
          max_score?: number
          replaces_assessment_id?: string | null
          score?: number | null
          submitted?: boolean
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessments_component_id_fkey"
            columns: ["component_id"]
            isOneToOne: false
            referencedRelation: "grade_components"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_replaces_assessment_id_fkey"
            columns: ["replaces_assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          course_id: string
          created_at: string
          id: string
          occurred_on: string
          session_id: string
          status: Database["public"]["Enums"]["attendance_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          occurred_on: string
          session_id: string
          status: Database["public"]["Enums"]["attendance_status"]
          user_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          occurred_on?: string
          session_id?: string
          status?: Database["public"]["Enums"]["attendance_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "course_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      course_sessions: {
        Row: {
          course_id: string
          end_time: string
          id: string
          label: string | null
          room: string | null
          start_time: string
          user_id: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          course_id: string
          end_time: string
          id?: string
          label?: string | null
          room?: string | null
          start_time: string
          user_id: string
          weekday: number
        }
        Update: {
          course_id?: string
          end_time?: string
          id?: string
          label?: string | null
          room?: string | null
          start_time?: string
          user_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "course_sessions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          citations: Json
          content: string
          conversation_id: string
          created_at: string
          id: string
          role: Database["public"]["Enums"]["chat_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          citations?: Json
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["chat_role"]
          user_id?: string
        }
        Update: {
          citations?: Json
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["chat_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [

        ]
      }
      course_files: {
        Row: {
          course_id: string | null
          created_at: string
          error: string | null
          id: string
          mime_type: string
          name: string
          page_count: number | null
          size_bytes: number
          status: Database["public"]["Enums"]["file_status"]
          storage_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          mime_type: string
          name: string
          page_count?: number | null
          size_bytes?: number
          status?: Database["public"]["Enums"]["file_status"]
          storage_path: string
          user_id?: string
        }
        Update: {
          course_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          mime_type?: string
          name?: string
          page_count?: number | null
          size_bytes?: number
          status?: Database["public"]["Enums"]["file_status"]
          storage_path?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_files_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          absence_limit: number
          code: string | null
          color: string | null
          created_at: string
          credits: number | null
          id: string
          instructor: string | null
          letter_scale: Json | null
          name: string
          semester_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          absence_limit?: number
          code?: string | null
          color?: string | null
          created_at?: string
          credits?: number | null
          id?: string
          instructor?: string | null
          letter_scale?: Json | null
          name: string
          semester_id: string
          user_id: string
        }
        Update: {
          absence_limit?: number
          code?: string | null
          color?: string | null
          created_at?: string
          credits?: number | null
          id?: string
          instructor?: string | null
          letter_scale?: Json | null
          name?: string
          semester_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
        ]
      }
      file_chunks: {
        Row: {
          chunk_index: number
          content: string
          file_id: string
          id: string
          page: number | null
          tsv: unknown
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chunk_index: number
          content: string
          file_id: string
          id?: string
          page?: number | null
          tsv?: unknown
          user_id?: string
        }
        Update: {
          chunk_index?: number
          content?: string
          file_id?: string
          id?: string
          page?: number | null
          tsv?: unknown
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "file_chunks_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "course_files"
            referencedColumns: ["id"]
          },
        ]
      }
      grade_components: {
        Row: {
          course_id: string
          id: string
          kind: Database["public"]["Enums"]["grade_component_kind"]
          name: string
          position: number
          score: number | null
          user_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          course_id: string
          id?: string
          kind: Database["public"]["Enums"]["grade_component_kind"]
          name: string
          position?: number
          score?: number | null
          user_id: string
          weight: number
        }
        Update: {
          course_id?: string
          id?: string
          kind?: Database["public"]["Enums"]["grade_component_kind"]
          name?: string
          position?: number
          score?: number | null
          user_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "grade_components_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          default_absence_limit: number
          display_name: string | null
          grade_template: NonNullable<Json>
          id: string
          letter_scale: NonNullable<Json>
          morning_summary_fallback_time: string
          morning_summary_lead_minutes: number
          quiet_hours_end: string | null
          quiet_hours_start: string | null
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_absence_limit?: number
          display_name?: string | null
          grade_template?: NonNullable<Json>
          id: string
          letter_scale?: NonNullable<Json>
          morning_summary_fallback_time?: string
          morning_summary_lead_minutes?: number
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_absence_limit?: number
          display_name?: string | null
          grade_template?: NonNullable<Json>
          id?: string
          letter_scale?: NonNullable<Json>
          morning_summary_fallback_time?: string
          morning_summary_lead_minutes?: number
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      semester_periods: {
        Row: {
          end_date: string
          id: string
          kind: Database["public"]["Enums"]["semester_period_kind"]
          name: string
          semester_id: string
          start_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          end_date: string
          id?: string
          kind: Database["public"]["Enums"]["semester_period_kind"]
          name: string
          semester_id: string
          start_date: string
          user_id: string
        }
        Update: {
          end_date?: string
          id?: string
          kind?: Database["public"]["Enums"]["semester_period_kind"]
          name?: string
          semester_id?: string
          start_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "semester_periods_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
        ]
      }
      semesters: {
        Row: {
          archived_at: string | null
          created_at: string
          end_date: string
          id: string
          name: string
          start_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          end_date: string
          id?: string
          name: string
          start_date: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          end_date?: string
          id?: string
          name?: string
          start_date?: string
          user_id?: string
        }
        Relationships: []
      }
      study_sessions: {
        Row: {
          assessment_id: string | null
          course_id: string
          created_at: string
          done: boolean
          duration_minutes: number
          id: string
          start_time: string
          study_date: string
          tasks: string | null
          topic: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assessment_id?: string | null
          course_id: string
          created_at?: string
          done?: boolean
          duration_minutes: number
          id?: string
          start_time: string
          study_date: string
          tasks?: string | null
          topic: string
          user_id?: string
        }
        Update: {
          assessment_id?: string | null
          course_id?: string
          created_at?: string
          done?: boolean
          duration_minutes?: number
          id?: string
          start_time?: string
          study_date?: string
          tasks?: string | null
          topic?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_sessions_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "study_sessions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      search_file_chunks: {
        Args: { course?: string; max_results?: number; query: string }
        Returns: {
          chunk_id: string
          content: string
          course_id: string
          file_id: string
          file_name: string
          page: number
          rank: number
        }[]
      }
    }
    Enums: {
      ai_action_operation: "create" | "update" | "delete"
      ai_action_status: "pending" | "applied" | "cancelled" | "undone"
      assessment_kind:
        | "exam"
        | "homework"
        | "project"
        | "lab"
        | "quiz"
        | "other"
      attendance_status: "attended" | "absent"
      chat_role: "user" | "assistant"
      file_status: "uploaded" | "indexing" | "indexed" | "failed"
      grade_component_kind:
        | "midterm"
        | "final"
        | "homework"
        | "attendance"
        | "class_performance"
        | "project"
        | "lab"
        | "quiz"
        | "other"
      semester_period_kind: "holiday" | "exam_week" | "break"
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

export const Constants = {
  public: {
    Enums: {
      ai_action_operation: ["create", "update", "delete"],
      ai_action_status: ["pending", "applied", "cancelled", "undone"],
      assessment_kind: ["exam", "homework", "project", "lab", "quiz", "other"],
      attendance_status: ["attended", "absent"],
      chat_role: ["user", "assistant"],
      file_status: ["uploaded", "indexing", "indexed", "failed"],
      grade_component_kind: [
        "midterm",
        "final",
        "homework",
        "attendance",
        "class_performance",
        "project",
        "lab",
        "quiz",
        "other",
      ],
      semester_period_kind: ["holiday", "exam_week", "break"],
    },
  },
} as const
