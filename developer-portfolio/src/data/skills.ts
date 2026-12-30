import type { SkillCategory } from "@/types/portfolio";

export const SKILL_CATEGORIES: readonly SkillCategory[] = [
  {
    id: "skills-frontend",
    name: "Frontend Development",
    skills: [
      "React.js",
      "Next.js",
      "TypeScript",
      "JavaScript",
      "HTML5",
      "CSS3",
    ],
  },
  {
    id: "skills-backend-mobile",
    name: "Backend & Mobile",
    skills: [
      "Node.js",
      "Express.js",
      "React Native",
      "REST APIs",
      "PostgreSQL",
      "Firebase",
    ],
  },
  {
    id: "skills-workflow",
    name: "Tools & Workflow",
    skills: ["Git", "GitHub", "VS Code", "Figma", "Postman", "Docker"],
  },
];
