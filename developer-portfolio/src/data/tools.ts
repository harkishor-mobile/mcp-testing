import type { ToolCategory } from "@/types/portfolio";

export const TOOL_CATEGORIES: readonly ToolCategory[] = [
  {
    id: "tools-environment",
    name: "Development Environment",
    tools: ["Visual Studio Code", "Android Studio", "Xcode", "Postman"],
  },
  {
    id: "tools-vcs-collaboration",
    name: "Version Control & Collaboration",
    tools: ["Git", "GitHub", "Jira", "Slack"],
  },
  {
    id: "tools-design-deployment",
    name: "Design & Deployment",
    tools: ["Figma", "Vercel", "Firebase", "Docker"],
  },
];
