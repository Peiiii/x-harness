export interface CounterEvidence {
  value?: number | null;
  raw?: string | null;
  text?: string | string[] | null;
  precision?: string;
  url?: string | null;
}
export interface PersonEvidence {
  inboundRelationship?: "follows-you" | "not-following-you" | "unknown";
  handle: string;
  url?: string;
  blue?: boolean | null;
  relationship?: string;
  biography?: string | null;
  following?: CounterEvidence | null;
  followers?: CounterEvidence | null;
}
