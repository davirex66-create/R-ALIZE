/**
 * Modelo de datos de RƎALIZE.
 * Estos tipos son el contrato entre la lógica de negocio y los adaptadores de
 * persistencia. Reflejan las tablas de supabase/migrations/0001_schema.sql.
 */

export type ID = string;
export type ISODate = string;

export type Role = "user" | "editor" | "moderator" | "admin";
export type UserStatus = "active" | "suspended" | "deleted";

export interface User {
  id: ID;
  handle: string;
  displayName: string;
  email?: string;
  passwordHash: string;
  role: Role;
  bio: string;
  avatarUrl?: string;
  interests: string[];
  status: UserStatus;
  suspendedUntil?: ISODate;
  totpSecret?: string;
  totpEnabled: boolean;
  isDemo: boolean;
  createdAt: ISODate;
  updatedAt: ISODate;
}

/** Identidad alternativa persistente (seudónimo) propiedad de un usuario. */
export interface Pseudonym {
  id: ID;
  ownerId: ID;
  handle: string;
  displayName: string;
  bio: string;
  createdAt: ISODate;
}

export interface Session {
  /** SHA-256 del token; el token en claro solo vive en la cookie. */
  id: string;
  userId: ID;
  pending2fa: boolean;
  createdAt: ISODate;
  expiresAt: ISODate;
  userAgent?: string;
}

export type PostKind =
  | "article"
  | "quick"
  | "debate"
  | "investigation"
  | "testimony"
  | "question"
  | "poll"
  | "counterpoint";

export const POST_KINDS: PostKind[] = [
  "article",
  "quick",
  "debate",
  "investigation",
  "testimony",
  "question",
  "poll",
  "counterpoint",
];

export type Nature =
  | "information"
  | "opinion"
  | "investigation"
  | "analysis"
  | "testimony"
  | "hypothesis"
  | "satire";

export const NATURES: Nature[] = [
  "information",
  "opinion",
  "investigation",
  "analysis",
  "testimony",
  "hypothesis",
  "satire",
];

export type IdentityMode = "profile" | "pseudonym" | "anonymous";
export type PostStatus = "draft" | "scheduled" | "published" | "hidden" | "removed";

export interface TimelineEntry {
  id: ID;
  date: string;
  text: string;
  sourceUrl?: string;
}

export interface InvestigationData {
  hypothesis: string;
  context: string;
  openQuestions: string[];
  findings: string[];
  contradictions: string[];
  provisional: string;
  timeline: TimelineEntry[];
  documents: { id: ID; label: string; url: string }[];
}

export interface InvestigationUpdate {
  id: ID;
  postId: ID;
  authorId: ID;
  text: string;
  createdAt: ISODate;
}

export interface PollData {
  options: { id: ID; label: string }[];
  closesAt?: ISODate;
}

export interface Footnote {
  n: number;
  text: string;
}

export interface Post {
  id: ID;
  slug: string;
  kind: PostKind;
  /** Autor real. NUNCA se expone públicamente si identityMode ≠ profile. */
  authorId: ID;
  identityMode: IdentityMode;
  pseudonymId?: ID;
  communityId: ID;
  title: string;
  subtitle?: string;
  /** HTML saneado en servidor. */
  body: string;
  excerpt: string;
  coverUrl?: string;
  coverCaption?: string;
  nature: Nature;
  tags: string[];
  lang: "es" | "en";
  status: PostStatus;
  publishAt: ISODate;
  createdAt: ISODate;
  updatedAt: ISODate;
  wordCount: number;
  readingMinutes: number;
  footnotes: Footnote[];
  counterpointOf?: ID;
  eventId?: ID;
  debateClaim?: string;
  investigation?: InvestigationData;
  poll?: PollData;
  /** Advertencia de contenido sensible (autor o moderación). */
  sensitive?: string;
  locked: boolean;
  featured: boolean;
  /** Nota de contexto añadida por moderación (no modifica el texto del autor). */
  contextNote?: { text: string; actionId: ID; createdAt: ISODate };
  hiddenReason?: string;
  isDemo: boolean;
}

export interface PostVersion {
  id: ID;
  postId: ID;
  title: string;
  subtitle?: string;
  body: string;
  note: string;
  createdAt: ISODate;
}

/** Corrección reconocida públicamente por el autor. */
export interface Correction {
  id: ID;
  postId: ID;
  authorId: ID;
  text: string;
  createdAt: ISODate;
}

export type CommentKind = "argument" | "counterargument" | "evidence" | "question" | "correction" | "opinion";
export const COMMENT_KINDS: CommentKind[] = [
  "argument",
  "counterargument",
  "evidence",
  "question",
  "correction",
  "opinion",
];
export type Stance = "for" | "against" | "alternative";

export interface Comment {
  id: ID;
  postId: ID;
  parentId?: ID;
  authorId: ID;
  identityMode: IdentityMode;
  pseudonymId?: ID;
  body: string;
  kind: CommentKind;
  stance?: Stance;
  quote?: string;
  sourceUrl?: string;
  edits: { body: string; at: ISODate }[];
  status: "visible" | "hidden" | "deleted";
  hiddenReason?: string;
  createdAt: ISODate;
  updatedAt: ISODate;
  isDemo: boolean;
}

export type ReactionType =
  | "well_argued"
  | "informative"
  | "needs_sources"
  | "questionable"
  | "made_me_think"
  | "adds_context";
export const REACTION_TYPES: ReactionType[] = [
  "well_argued",
  "informative",
  "needs_sources",
  "questionable",
  "made_me_think",
  "adds_context",
];

export interface Reaction {
  id: ID;
  targetType: "post" | "comment";
  targetId: ID;
  userId: ID;
  type: ReactionType;
  createdAt: ISODate;
}

export type SourceType =
  | "scientific"
  | "official"
  | "primary"
  | "journalism"
  | "statistics"
  | "testimony"
  | "opinion"
  | "unverified";
export const SOURCE_TYPES: SourceType[] = [
  "scientific",
  "official",
  "primary",
  "journalism",
  "statistics",
  "testimony",
  "opinion",
  "unverified",
];

export interface Source {
  id: ID;
  postId: ID;
  addedBy: ID;
  url?: string;
  title: string;
  author?: string;
  date?: string;
  type: SourceType;
  relevance: string;
  claim: string;
  stance: "supports" | "challenges" | "context";
  createdAt: ISODate;
  isDemo: boolean;
}

/** Afirmación concreta de una publicación señalada para contraste. */
export interface Claim {
  id: ID;
  postId: ID;
  raisedBy: ID;
  quote: string;
  question: string;
  status: "open" | "addressed";
  createdAt: ISODate;
}

export interface Community {
  id: ID;
  slug: string;
  name: string;
  description: { es: string; en: string };
  rules: string[];
  createdBy?: ID;
  status: "active" | "pending" | "rejected";
  createdAt: ISODate;
  isDemo: boolean;
}

export interface CommunityMember {
  communityId: ID;
  userId: ID;
  role: "member" | "moderator";
  joinedAt: ISODate;
}

export interface Bookmark {
  userId: ID;
  targetType: "post" | "comment";
  targetId: ID;
  createdAt: ISODate;
}

export interface Follow {
  followerId: ID;
  followeeId: ID;
  createdAt: ISODate;
}

export type NotificationType =
  | "reply"
  | "mention"
  | "follow"
  | "counterpoint"
  | "source"
  | "claim"
  | "moderation"
  | "appeal"
  | "message";

export interface Notification {
  id: ID;
  userId: ID;
  type: NotificationType;
  text: string;
  href: string;
  read: boolean;
  createdAt: ISODate;
}

export interface Conversation {
  id: ID;
  participantIds: ID[];
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface Message {
  id: ID;
  conversationId: ID;
  senderId: ID;
  body: string;
  createdAt: ISODate;
  readBy: ID[];
}

export interface PollVote {
  postId: ID;
  optionId: ID;
  userId: ID;
  createdAt: ISODate;
}

export type ReportReason =
  | "threat"
  | "harassment"
  | "doxxing"
  | "sexual_exploitation"
  | "illegal"
  | "violence"
  | "impersonation"
  | "scam"
  | "spam"
  | "coordinated"
  | "malware"
  | "intimate"
  | "misleading"
  | "other";

export const REPORT_REASONS: ReportReason[] = [
  "threat",
  "harassment",
  "doxxing",
  "sexual_exploitation",
  "illegal",
  "violence",
  "impersonation",
  "scam",
  "spam",
  "coordinated",
  "malware",
  "intimate",
  "misleading",
  "other",
];

export interface Report {
  id: ID;
  targetType: "post" | "comment" | "user";
  targetId: ID;
  reporterId: ID;
  reason: ReportReason;
  details: string;
  status: "open" | "resolved" | "dismissed";
  resolution?: string;
  resolvedBy?: ID;
  createdAt: ISODate;
  resolvedAt?: ISODate;
}

export type ModerationActionType =
  | "dismiss_report"
  | "add_context"
  | "mark_sensitive"
  | "hide_post"
  | "restore_post"
  | "hide_comment"
  | "restore_comment"
  | "lock_post"
  | "unlock_post"
  | "suspend_user"
  | "unsuspend_user"
  | "approve_community"
  | "reject_community"
  | "change_role"
  | "feature_post"
  | "unfeature_post"
  | "announcement";

export interface ModerationAction {
  id: ID;
  actorId: ID;
  actorRole: Role;
  action: ModerationActionType;
  targetType: "post" | "comment" | "user" | "community" | "report" | "site";
  targetId: ID;
  /** Usuario afectado (si lo hay): puede apelar. */
  affectedUserId?: ID;
  reason: string;
  rule?: string;
  reportId?: ID;
  createdAt: ISODate;
  reversedAt?: ISODate;
}

export interface Appeal {
  id: ID;
  actionId: ID;
  userId: ID;
  text: string;
  status: "open" | "upheld" | "reversed";
  reviewerId?: ID;
  response?: string;
  createdAt: ISODate;
  resolvedAt?: ISODate;
}

export interface ReputationEvent {
  id: ID;
  userId: ID;
  delta: number;
  reason:
    | "source_added"
    | "quality_reaction"
    | "correction_published"
    | "counterpoint_published"
    | "investigation_update"
    | "context_added"
    | "claim_addressed"
    | "sanction_upheld"
    | "sanction_reversed";
  refId?: ID;
  createdAt: ISODate;
}

export interface UserSettings {
  userId: ID;
  theme: "dark" | "light";
  locale: "es" | "en";
  personalization: boolean;
  feedOrder: "recommended" | "chronological";
  interests: string[];
  hiddenTopics: string[];
  showSensitive: boolean;
  keepSearchHistory: boolean;
  recentSearches: string[];
  /** Señales implícitas (comunidades leídas). Se pueden restablecer. */
  affinity: Record<string, number>;
  exploreOtherPerspectives: boolean;
}

export type Verification = "confirmed" | "developing" | "unverified";

export interface WorldEvent {
  id: ID;
  slug: string;
  title: string;
  summary: string;
  region: string;
  category: string;
  status: Verification;
  updates: { id: ID; at: ISODate; text: string; verification: Verification; sourceLabel: string }[];
  createdAt: ISODate;
  isDemo: boolean;
}

export interface Announcement {
  id: ID;
  text: string;
  active: boolean;
  createdAt: ISODate;
}

export interface AuditEntry {
  id: ID;
  actorId: ID;
  action: string;
  details: string;
  createdAt: ISODate;
}

export interface SiteConfig {
  bigPictureId?: ID;
  dailyQuestion: { es: string; en: string };
}

export interface Database {
  version: number;
  users: User[];
  pseudonyms: Pseudonym[];
  sessions: Session[];
  posts: Post[];
  postVersions: PostVersion[];
  corrections: Correction[];
  investigationUpdates: InvestigationUpdate[];
  comments: Comment[];
  reactions: Reaction[];
  sources: Source[];
  claims: Claim[];
  communities: Community[];
  communityMembers: CommunityMember[];
  bookmarks: Bookmark[];
  follows: Follow[];
  notifications: Notification[];
  conversations: Conversation[];
  messages: Message[];
  pollVotes: PollVote[];
  reports: Report[];
  moderationActions: ModerationAction[];
  appeals: Appeal[];
  reputationEvents: ReputationEvent[];
  settings: UserSettings[];
  events: WorldEvent[];
  announcements: Announcement[];
  audit: AuditEntry[];
  site: SiteConfig;
}
