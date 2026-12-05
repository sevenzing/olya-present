export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type GameSession = {
  id: string;
  public_id: string;
  host_user_id: string;
  phase: 'lobby' | 'started' | 'finished';
  is_test: boolean;
  intro_complete: boolean;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  coffee_brewed_at: string | null;
  ending_seen_at: string | null;
  bean_threshold_dialogue_seen_at: string | null;
  all_quests_dialogue_seen_at: string | null;
};

export type Participant = {
  id: string;
  session_id: string;
  auth_user_id: string;
  role: 'host' | 'agent';
  display_name: string;
  agent_code: string | null;
  join_order: number | null;
  joined_at: string;
};

type MazeProgress = {
  session_id: string;
  run_started_at: string;
  x: number;
  y: number;
  revision: number;
};

type ToasterPuzzleProgress = {
  session_id: string;
  connections: Json;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      agent_code_pool: {
        Row: { code: string; sort_order: number; slug: string; emoji: string };
        Insert: { code: string; sort_order: number; slug: string; emoji: string };
        Update: { code?: string; sort_order?: number; slug?: string; emoji?: string };
        Relationships: [];
      };
      game_sessions: {
        Row: GameSession;
        Insert: {
          id?: string;
          host_user_id: string;
          phase?: 'lobby' | 'started' | 'finished';
          is_test?: boolean;
          intro_complete?: boolean;
        };
        Update: {
          phase?: 'lobby' | 'started' | 'finished';
          is_test?: boolean;
          intro_complete?: boolean;
          started_at?: string | null;
          finished_at?: string | null;
          coffee_brewed_at?: string | null;
          ending_seen_at?: string | null;
          bean_threshold_dialogue_seen_at?: string | null;
          all_quests_dialogue_seen_at?: string | null;
        };
        Relationships: [];
      };
      participants: {
        Row: Participant;
        Insert: {
          id?: string;
          session_id: string;
          auth_user_id: string;
          role: 'host' | 'agent';
          display_name: string;
          agent_code?: string | null;
          join_order?: number | null;
        };
        Update: { display_name?: string };
        Relationships: [];
      };
      maze_progress: {
        Row: MazeProgress;
        Insert: MazeProgress;
        Update: Partial<MazeProgress>;
        Relationships: [];
      };
      toaster_puzzle_progress: {
        Row: ToasterPuzzleProgress;
        Insert: {
          session_id: string;
          connections?: Json;
          updated_at?: string;
        };
        Update: { connections?: Json; updated_at?: string };
        Relationships: [];
      };
      quest_assignments: {
        Row: {
          session_id: string;
          participant_id: string;
          quest_id: string;
          assignment_order: number;
          created_at: string;
        };
        Insert: {
          session_id: string;
          participant_id: string;
          quest_id: string;
          assignment_order: number;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      quest_completions: {
        Row: { session_id: string; quest_id: string; completed_at: string };
        Insert: { session_id: string; quest_id: string; completed_at?: string };
        Update: never;
        Relationships: [];
      };
      quest_answer_locks: {
        Row: { session_id: string; quest_id: string; locked_until: string };
        Insert: { session_id: string; quest_id: string; locked_until: string };
        Update: { locked_until?: string };
        Relationships: [];
      };
      helper_search_locks: {
        Row: { session_id: string; participant_id: string; locked_until: string };
        Insert: { session_id: string; participant_id: string; locked_until: string };
        Update: { locked_until?: string };
        Relationships: [];
      };
      session_tv_commands: {
        Row: {
          id: number;
          session_id: string;
          command: Json;
          created_at: string;
          acknowledged_at: string | null;
        };
        Insert: {
          id?: never;
          session_id: string;
          command: Json;
          created_at?: string;
          acknowledged_at?: string | null;
        };
        Update: { acknowledged_at?: string | null };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      apply_maze_move: {
        Args: {
          p_session_id: string;
          p_run_started_at: string;
          p_expected_revision: number;
          p_x: number;
          p_y: number;
          p_finished: boolean;
        };
        Returns: boolean;
      };
      brew_session_coffee: {
        Args: { p_session_id: string; p_bean_threshold: number; p_quest_rewards: Json };
        Returns: boolean;
      };
      mark_session_ending_seen: {
        Args: { p_session_id: string };
        Returns: boolean;
      };
      set_session_quest_completion: {
        Args: { p_session_id: string; p_quest_id: string; p_completed: boolean };
        Returns: boolean;
      };
      leave_game_lobby: {
        Args: { p_session_id: string; p_user_id: string };
        Returns: boolean;
      };
      create_game_lobby: {
        Args: { p_host_user_id: string; p_host_name: string };
        Returns: GameSession;
      };
      join_game_lobby: {
        Args: { p_session_id: string; p_user_id: string; p_display_name: string };
        Returns: Participant;
      };
      start_game_session: {
        Args: {
          p_session_id: string;
          p_host_user_id: string;
          p_quest_ids: string[];
          p_helpers_per_standard_quest: number;
          p_shared_quest_id: string;
        };
        Returns: GameSession;
      };
      submit_quest_answer: {
        Args: {
          p_session_id: string;
          p_quest_id: string;
          p_is_correct: boolean;
        };
        Returns: { completed: boolean; locked_until: string | null; locked: boolean }[];
      };
      user_can_read_lobby_topic: {
        Args: { p_user_id: string; p_topic: string };
        Returns: boolean;
      };
    };
    Enums: {
      session_phase: 'lobby' | 'started' | 'finished';
      participant_role: 'host' | 'agent';
    };
    CompositeTypes: Record<string, never>;
  };
};
