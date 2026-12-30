import type { ProfileData } from "@/types/portfolio";

export const PROFILE_DATA: ProfileData = {
  name: "[DEVELOPER_NAME]",
  role: "[ROLE_TITLE]",
  availabilityStatus: "[AVAILABILITY_STATUS]",
  heroSummary: "[HERO_SUMMARY]",
  aboutParagraphs: ["[ABOUT_PARAGRAPH_1]", "[ABOUT_PARAGRAPH_2]"],
  highlights: [
    { label: "Experience", value: "[YEARS_EXPERIENCE]" },
    { label: "Location", value: "[LOCATION]" },
    { label: "Focus", value: "[FOCUS_AREA]" },
    { label: "Availability", value: "[OPEN_TO_OPPORTUNITIES]" },
  ],
  location: "[LOCATION]",
  email: "[EMAIL]",
  contactCtaText: "[CONTACT_CTA_TEXT]",
  socials: [
    { label: "GitHub", href: "[GITHUB_URL]", platform: "github" },
    { label: "LinkedIn", href: "[LINKEDIN_URL]", platform: "linkedin" },
    { label: "Email", href: "mailto:[EMAIL]", platform: "email" },
  ],
};
