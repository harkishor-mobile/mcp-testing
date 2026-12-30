import type { ExperienceItem } from "@/types/portfolio";

export const EXPERIENCE_ITEMS: readonly ExperienceItem[] = [
  {
    id: "experience-novatech",
    role: "Senior Frontend Developer",
    company: "NovaTech Solutions",
    location: "San Francisco, CA · Hybrid",
    timeframe: "Jan 2023 – Present",
    highlights: [
      "Developed scalable web applications using React, Next.js, and TypeScript.",
      "Improved application performance and reduced page load times by 35%.",
      "Collaborated with designers and backend developers to deliver responsive interfaces.",
      "Mentored junior developers and reviewed code for quality and maintainability.",
    ],
    technologies: ["React", "Next.js", "TypeScript", "Tailwind CSS"],
  },
];
