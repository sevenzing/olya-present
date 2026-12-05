export type Guest = {
  id: string;
  display_name: string;
  helper_slug: string;
  helper_emoji: string;
  join_order: number;
};

export type LobbySession = {
  id: string;
  public_id: string;
  phase: 'lobby' | 'started' | 'finished';
  intro_complete: boolean;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
};

export type LobbySnapshot = {
  session: LobbySession | null;
  guests: Guest[];
};

export type JoinedAgent = {
  id: string;
  role: 'agent';
  display_name: string;
  helper_slug: string;
  helper_emoji: string;
  join_order: number;
};

export type QuestAssignment = {
  quest_id: string;
  assignment_order: number;
};
