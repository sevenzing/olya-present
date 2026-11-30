export type Guest = {
  id: string;
  display_name: string;
  agent_code: string;
  join_order: number;
};

export type LobbySession = {
  id: string;
  phase: 'lobby' | 'started';
  created_at: string;
  started_at: string | null;
};

export type LobbySnapshot = {
  session: LobbySession | null;
  guests: Guest[];
};

export type JoinedAgent = {
  id: string;
  role: 'agent';
  display_name: string;
  agent_code: string;
  join_order: number;
};
