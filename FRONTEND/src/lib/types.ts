export interface EventSummary {
  id: string;
  name: string;
  submission_code: string;
  status: string;
  project_count: number;
  created_at: string;
  start_date?: string | null;
  end_date?: string | null;
  is_demo?: boolean;
  ai_weight?: number;
}

export interface PublicEvent {
  name: string;
  status: string;
  organizer_name: string;
  start_date?: string | null;
  end_date?: string | null;
}

export interface DashboardStats {
  total_submissions: number;
  scored: number;
  pending: number;
  flagged: number;
  average_score: number;
}

export interface LeaderboardEntry {
  project_id: string;
  team_name: string;
  title: string;
  total_score: number | null;
  status: string;
  flagged: boolean;
}

export interface Evaluation {
  status: "pending" | "scoring" | "done" | "failed" | string;
  innovation_score: number | null;
  technical_score: number | null;
  impact_score: number | null;
  presentation_score: number | null;
  total_score: number | null;
  summary: string | null;
  strengths: string[] | null;
  weaknesses: string[] | null;
  suggestions: string[] | null;
  error_message?: string | null;
}

export interface PlagiarismFlag {
  similar_to_id: string;
  similar_to_title?: string;
  similarity_score: number;
  reason: string;
}

export interface Project {
  id: string;
  team_name: string;
  leader_name?: string | null;
  team_email?: string | null;
  members?: string | null;
  title: string;
  tagline?: string | null;
  problem_statement?: string | null;
  description: string;
  github_url?: string | null;
  demo_url?: string | null;
  tech_stack?: string | null;
  track?: string | null;
  evaluation?: Evaluation | null;
  plagiarism_flags?: PlagiarismFlag[];
  created_at?: string;
}

export interface TeamOut {
  id: string;
  team_id: string;
  name: string;
  leader_name?: string | null;
  email?: string | null;
  phone?: string | null;
  college?: string | null;
  members?: string | null;
  member_count: number;
  status: "registered" | "submitted" | "disqualified" | string;
  created_at: string;
}

export interface ParticipantOut {
  id: string;
  team_name: string;
  leader_name?: string | null;
  team_email?: string | null;
  members?: string | null;
  member_count: number;
  project_title: string;
  project_id: string;
  event_name: string;
  event_code: string;
  created_at: string;
}

export interface MyProjectOut {
  id: string;
  project_id: string;
  event_id: string;
  event_name: string;
  event_code: string;
  team_name: string;
  title: string;
  tagline?: string | null;
  track?: string | null;
  total_score: number | null;
  status: string;
  flagged: boolean;
  created_at: string;
}

export interface AnalyticsOut {
  total_events: number;
  active_events: number;
  total_projects: number;
  scored_projects: number;
  pending_projects: number;
  flagged_projects: number;
  average_score: number;
  highest_score?: number;
  lowest_score?: number;
  dimension_averages: Record<string, number>;
  score_distribution: { range: string; count: number }[];
  track_breakdown: { track: string; count: number }[];
  tech_breakdown?: { tech: string; count: number }[];
  submissions_over_time: { date: string; count: number }[];
  top_projects: { id: string; title: string; team_name: string; total_score: number | null }[];
}
