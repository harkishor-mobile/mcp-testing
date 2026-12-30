export interface NavItem {
  label: string;
  href: `#${string}`;
}

export type SocialPlatform = "github" | "linkedin" | "email" | "website" | "x";

export interface SocialLink {
  label: string;
  href: string;
  platform: SocialPlatform;
}

export interface HighlightItem {
  label: string;
  value: string;
}

export interface ProfileData {
  name: string;
  role: string;
  availabilityStatus: string;
  heroSummary: string;
  aboutParagraphs: readonly string[];
  highlights: readonly HighlightItem[];
  location: string;
  email: string;
  resumeUrl?: string;
  profileImagePath?: string;
  contactCtaText: string;
  socials: readonly SocialLink[];
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  location?: string;
  timeframe: string;
  highlights: readonly string[];
  technologies: readonly string[];
}

export interface SkillCategory {
  id: string;
  name: string;
  description?: string;
  skills: readonly string[];
}

export interface ProjectItem {
  id: string;
  title: string;
  summary: string;
  technologies: readonly string[];
  imagePath?: string;
  liveDemoUrl?: string;
  repoUrl?: string;
  featured?: boolean;
}

export interface AchievementItem {
  id: string;
  title: string;
  issuer: string;
  date: string;
  summary: string;
  url?: string;
}

export interface ToolCategory {
  id: string;
  name: string;
  tools: readonly string[];
}

export interface ContactFormValues {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export type FormStatus =
  | { state: "idle" }
  | { state: "submitting" }
  | { state: "success"; message: string }
  | { state: "error"; message: string };
