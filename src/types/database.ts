export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '17.2';
  };
  public: {
    Tables: {
      accounts: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          opening_balance: number;
          type: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          opening_balance?: number;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          opening_balance?: number;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      bills: {
        Row: {
          amount: number;
          created_at: string;
          id: string;
          last_paid_at: string | null;
          name: string;
          next_due_date: string;
          remind_days_before: number;
          repeat_rule: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          id?: string;
          last_paid_at?: string | null;
          name: string;
          next_due_date: string;
          remind_days_before?: number;
          repeat_rule?: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          id?: string;
          last_paid_at?: string | null;
          name?: string;
          next_due_date?: string;
          remind_days_before?: number;
          repeat_rule?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          color: string;
          created_at: string;
          icon: string;
          id: string;
          kind: string;
          monthly_budget: number | null;
          name: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          color?: string;
          created_at?: string;
          icon?: string;
          id?: string;
          kind: string;
          monthly_budget?: number | null;
          name: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          color?: string;
          created_at?: string;
          icon?: string;
          id?: string;
          kind?: string;
          monthly_budget?: number | null;
          name?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      documents: {
        Row: {
          created_at: string;
          expiry_date: string | null;
          file_path: string;
          id: string;
          title: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          expiry_date?: string | null;
          file_path: string;
          id?: string;
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          expiry_date?: string | null;
          file_path?: string;
          id?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      habit_logs: {
        Row: {
          created_at: string;
          habit_id: string;
          id: string;
          log_date: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          habit_id: string;
          id?: string;
          log_date?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          habit_id?: string;
          id?: string;
          log_date?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      habits: {
        Row: {
          created_at: string;
          days_of_week: number[];
          id: string;
          name: string;
          reminder_time: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          days_of_week?: number[];
          id?: string;
          name: string;
          reminder_time?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          days_of_week?: number[];
          id?: string;
          name?: string;
          reminder_time?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      incidents: {
        Row: {
          created_at: string;
          ended_at: string | null;
          id: string;
          monitor_id: string;
          reason: string;
          started_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          ended_at?: string | null;
          id?: string;
          monitor_id: string;
          reason?: string;
          started_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          ended_at?: string | null;
          id?: string;
          monitor_id?: string;
          reason?: string;
          started_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      loan_payments: {
        Row: {
          account_id: string | null;
          amount: number;
          created_at: string;
          id: string;
          loan_id: string;
          paid_at: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          account_id?: string | null;
          amount: number;
          created_at?: string;
          id?: string;
          loan_id: string;
          paid_at?: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          account_id?: string | null;
          amount?: number;
          created_at?: string;
          id?: string;
          loan_id?: string;
          paid_at?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      loans: {
        Row: {
          amount: number;
          created_at: string;
          direction: string;
          due_date: string | null;
          id: string;
          loan_date: string;
          note: string;
          person: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          direction: string;
          due_date?: string | null;
          id?: string;
          loan_date?: string;
          note?: string;
          person: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          direction?: string;
          due_date?: string | null;
          id?: string;
          loan_date?: string;
          note?: string;
          person?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      monitor_checks: {
        Row: {
          checked_at: string;
          created_at: string;
          id: string;
          is_up: boolean;
          monitor_id: string;
          response_ms: number | null;
          status_code: number | null;
          user_id: string;
        };
        Insert: {
          checked_at?: string;
          created_at?: string;
          id?: string;
          is_up: boolean;
          monitor_id: string;
          response_ms?: number | null;
          status_code?: number | null;
          user_id: string;
        };
        Update: {
          checked_at?: string;
          created_at?: string;
          id?: string;
          is_up?: boolean;
          monitor_id?: string;
          response_ms?: number | null;
          status_code?: number | null;
          user_id?: string;
        };
        Relationships: [];
      };
      monitors: {
        Row: {
          active: boolean;
          created_at: string;
          fail_count: number;
          id: string;
          last_checked_at: string | null;
          last_response_ms: number | null;
          last_status: string;
          last_status_code: number | null;
          name: string;
          updated_at: string;
          url: string;
          user_id: string;
        };
        Insert: {
          active?: boolean;
          created_at?: string;
          fail_count?: number;
          id?: string;
          last_checked_at?: string | null;
          last_response_ms?: number | null;
          last_status?: string;
          last_status_code?: number | null;
          name: string;
          updated_at?: string;
          url: string;
          user_id?: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          fail_count?: number;
          id?: string;
          last_checked_at?: string | null;
          last_response_ms?: number | null;
          last_status?: string;
          last_status_code?: number | null;
          name?: string;
          updated_at?: string;
          url?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      notes: {
        Row: {
          body: string;
          created_at: string;
          id: string;
          pinned: boolean;
          tags: string[];
          title: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          body?: string;
          created_at?: string;
          id?: string;
          pinned?: boolean;
          tags?: string[];
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: string;
          pinned?: boolean;
          tags?: string[];
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_path: string | null;
          created_at: string;
          currency: string;
          full_name: string;
          id: string;
          updated_at: string;
        };
        Insert: {
          avatar_path?: string | null;
          created_at?: string;
          currency?: string;
          full_name?: string;
          id: string;
          updated_at?: string;
        };
        Update: {
          avatar_path?: string | null;
          created_at?: string;
          currency?: string;
          full_name?: string;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      push_tokens: {
        Row: {
          created_at: string;
          device_name: string;
          id: string;
          token: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          device_name?: string;
          id?: string;
          token: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          device_name?: string;
          id?: string;
          token?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      tasks: {
        Row: {
          created_at: string;
          done_at: string | null;
          due_at: string | null;
          id: string;
          priority: string;
          repeat_rule: string;
          title: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          done_at?: string | null;
          due_at?: string | null;
          id?: string;
          priority?: string;
          repeat_rule?: string;
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          done_at?: string | null;
          due_at?: string | null;
          id?: string;
          priority?: string;
          repeat_rule?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      transactions: {
        Row: {
          account_id: string;
          amount: number;
          category_id: string | null;
          created_at: string;
          happened_at: string;
          id: string;
          note: string;
          to_account_id: string | null;
          type: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          account_id: string;
          amount: number;
          category_id?: string | null;
          created_at?: string;
          happened_at?: string;
          id?: string;
          note?: string;
          to_account_id?: string | null;
          type: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          account_id?: string;
          amount?: number;
          category_id?: string | null;
          created_at?: string;
          happened_at?: string;
          id?: string;
          note?: string;
          to_account_id?: string | null;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      account_balances: {
        Row: {
          created_at: string | null;
          current_balance: number | null;
          id: string | null;
          name: string | null;
          opening_balance: number | null;
          transaction_delta: number | null;
          type: string | null;
          updated_at: string | null;
          user_id: string | null;
        };
        Relationships: [];
      };
      loan_balances: {
        Row: {
          amount: number | null;
          created_at: string | null;
          direction: string | null;
          due_date: string | null;
          id: string | null;
          loan_date: string | null;
          note: string | null;
          paid_total: number | null;
          person: string | null;
          remaining_amount: number | null;
          updated_at: string | null;
          user_id: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      pay_bill: {
        Args: {
          p_account_id: string;
          p_amount?: number;
          p_bill_id: string;
          p_category_id?: string;
        };
        Returns: {
          amount: number;
          created_at: string;
          id: string;
          last_paid_at: string | null;
          name: string;
          next_due_date: string;
          remind_days_before: number;
          repeat_rule: string;
          updated_at: string;
          user_id: string;
        };
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
