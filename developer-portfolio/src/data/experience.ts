import type { ExperienceItem } from "@/types/portfolio";

export const EXPERIENCE_ITEMS: readonly ExperienceItem[] = [
  {
    id: "experience-1",
    role: "[JOB_TITLE]",
    company: "[COMPANY_NAME]",
    location: "[WORK_LOCATION]",
    timeframe: "[START_DATE] – [END_DATE]",
    highlights: [
      "[RESPONSIBILITY_OR_IMPACT_ITEM_1]",
      "[RESPONSIBILITY_OR_IMPACT_ITEM_2]",
    ],
    technologies: ["[TECH_TAG_1]", "[TECH_TAG_2]"],
  },
];
