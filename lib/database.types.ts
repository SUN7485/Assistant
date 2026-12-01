
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "assignments": {
                  Row: {
                    "created_at": string,"created_by": string,"group_id": string,"id": string,"questions": number,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string,"group_id": string,"id"?: string,"questions": number,"title": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"group_id"?: string,"id"?: string,"questions"?: number,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assignments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assignments_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"attendance": {
                  Row: {
                    "day": string,"group_id": string,"recorded_at": string,"recorded_by": string,"status": string,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"group_id": string,"recorded_at"?: string,"recorded_by"?: string,"status": string,"student_id": string
                  }
                  Update: {
                    "day"?: string,"group_id"?: string,"recorded_at"?: string,"recorded_by"?: string,"status"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"attendance_scans": {
                  Row: {
                    "device": string,"new_device": boolean,"scanned_at": string,"session_id": string,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "device": string,"new_device"?: boolean,"scanned_at"?: string,"session_id": string,"student_id": string
                  }
                  Update: {
                    "device"?: string,"new_device"?: boolean,"scanned_at"?: string,"session_id"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_scans_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "attendance_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_scans_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"attendance_sessions": {
                  Row: {
                    "closed_at": string | null,"day": string,"group_id": string,"id": string,"late_after": number,"opened_at": string,"opened_by": string,"secret": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string | null,"day"?: string,"group_id": string,"id"?: string,"late_after"?: number,"opened_at"?: string,"opened_by"?: string,"secret"?: string
                  }
                  Update: {
                    "closed_at"?: string | null,"day"?: string,"group_id"?: string,"id"?: string,"late_after"?: number,"opened_at"?: string,"opened_by"?: string,"secret"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_sessions_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_sessions_opened_by_fkey"
      columns: ["opened_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"enrollments": {
                  Row: {
                    "group_id": string,"joined_at": string,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"joined_at"?: string,"student_id": string
                  }
                  Update: {
                    "group_id"?: string,"joined_at"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "enrollments_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"grades": {
                  Row: {
                    "blank": number,"correct": number,"graded_at": string,"graded_by": string,"note": string,"submission_id": string,"unclear": number,"wrong": number
                  }
                  ComputedFields: never
                  Insert: {
                    "blank"?: number,"correct": number,"graded_at"?: string,"graded_by"?: string,"note"?: string,"submission_id": string,"unclear"?: number,"wrong": number
                  }
                  Update: {
                    "blank"?: number,"correct"?: number,"graded_at"?: string,"graded_by"?: string,"note"?: string,"submission_id"?: string,"unclear"?: number,"wrong"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "grades_graded_by_fkey"
      columns: ["graded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "grades_submission_id_fkey"
      columns: ["submission_id"]
isOneToOne: true
      referencedRelation: "submissions"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"id": string,"monthly_fee": number,"name": string,"schedule": string,"teacher_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"monthly_fee"?: number,"name": string,"schedule"?: string,"teacher_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"monthly_fee"?: number,"name"?: string,"schedule"?: string,"teacher_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "groups_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notices": {
                  Row: {
                    "body": string,"created_at": string,"created_by": string,"group_id": string | null,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"created_by"?: string,"group_id"?: string | null,"id"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"created_by"?: string,"group_id"?: string | null,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notices_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notices_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"group_id": string,"month": string,"paid_at": string,"recorded_by": string,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"group_id": string,"month": string,"paid_at"?: string,"recorded_by"?: string,"student_id": string
                  }
                  Update: {
                    "amount"?: number,"group_id"?: string,"month"?: string,"paid_at"?: string,"recorded_by"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "can_add_students": boolean,"can_attendance": boolean,"can_grade": boolean,"can_see_payments": boolean,"created_at": string,"full_name": string,"id": string,"parent_phone": string | null,"phone": string,"role": string,"subject": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "can_add_students"?: boolean,"can_attendance"?: boolean,"can_grade"?: boolean,"can_see_payments"?: boolean,"created_at"?: string,"full_name": string,"id": string,"parent_phone"?: string | null,"phone": string,"role": string,"subject"?: string | null
                  }
                  Update: {
                    "can_add_students"?: boolean,"can_attendance"?: boolean,"can_grade"?: boolean,"can_see_payments"?: boolean,"created_at"?: string,"full_name"?: string,"id"?: string,"parent_phone"?: string | null,"phone"?: string,"role"?: string,"subject"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"special_fees": {
                  Row: {
                    "group_id": string,"monthly_fee": number,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"monthly_fee": number,"student_id": string
                  }
                  Update: {
                    "group_id"?: string,"monthly_fee"?: number,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "special_fees_student_id_group_id_fkey"
      columns: ["student_id","group_id"]
isOneToOne: true
      referencedRelation: "enrollments"
      referencedColumns: ["student_id","group_id"]
    },{
      foreignKeyName: "special_fees_student_id_group_id_fkey"
      columns: ["student_id","group_id"]
isOneToOne: true
      referencedRelation: "student_stats"
      referencedColumns: ["student_id","group_id"]
    }
                  ]
                },"submissions": {
                  Row: {
                    "assignment_id": string,"created_at": string,"id": string,"photo_paths": (string)[],"status": string,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignment_id": string,"created_at"?: string,"id"?: string,"photo_paths": (string)[],"status"?: string,"student_id"?: string
                  }
                  Update: {
                    "assignment_id"?: string,"created_at"?: string,"id"?: string,"photo_paths"?: (string)[],"status"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "submissions_assignment_id_fkey"
      columns: ["assignment_id"]
isOneToOne: false
      referencedRelation: "assignments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submissions_assignment_id_fkey"
      columns: ["assignment_id"]
isOneToOne: false
      referencedRelation: "homework_counts"
      referencedColumns: ["assignment_id"]
    },{
      foreignKeyName: "submissions_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "absent_twice": {
                  Row: {
                    "group_id": string,"student_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "attendance_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"homework_counts": {
                  Row: {
                    "assignment_id": string,"group_id": string,"sent": number | null,"waiting": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "assignments_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"last_class": {
                  Row: {
                    "came": number | null,"day": string,"group_id": string,"total": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "attendance_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"student_stats": {
                  Row: {
                    "absent": number | null,"average": number | null,"classes": number | null,"graded": number | null,"group_id": string,"late": number | null,"present": number | null,"student_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "enrollments_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "attendance_code_ok":
{ Args: { "secret": string,"sid": string,"sig": string,"step": number }; Returns: boolean
                           },
"attendance_step_fresh":
{ Args: { "step": number }; Returns: boolean
                           },
"cairo_today":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"close_attendance_session":
{ Args: { "sid": string }; Returns: number
                           },
"drop_orphan_login":
{ Args: { "mail": string }; Returns: boolean
                           },
"grade_submission":
{ Args: { "n_blank"?: number,"n_correct": number,"n_unclear"?: number,"n_wrong": number,"seen": string,"sub": string,"teacher_note": string }; Returns: string
                           },
"in_group":
{ Args: { "g": string }; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"my_role":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"open_attendance_session":
{ Args: { "g": string,"late"?: number }; Returns: string
                           },
"own_pages":
{ Args: { "assignment": string,"paths": (string)[] }; Returns: boolean
                           },
"scan_attendance":
{ Args: { "code": string,"device": string }; Returns: Json
                           },
"schema_version":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"sent_to":
{ Args: { "a": string }; Returns: boolean
                           },
"solution_slot":
{ Args: { "path": string }; Returns: boolean
                           },
"teacher_can":
{ Args: { "perm": string }; Returns: boolean
                           },
"teaches_assignment":
{ Args: { "a": string }; Returns: boolean
                           },
"teaches_group":
{ Args: { "g": string }; Returns: boolean
                           },
"teaches_student":
{ Args: { "s": string }; Returns: boolean
                           },
"teaches_submission":
{ Args: { "sub": string }; Returns: boolean
                           },
"was_in_group":
{ Args: { "g": string }; Returns: boolean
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
