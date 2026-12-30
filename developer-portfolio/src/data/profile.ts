import type { ProfileData } from "@/types/portfolio";

export const PROFILE_DATA: ProfileData = {
  name: "Alex Morgan",
  role: "Senior Frontend Developer",
  availabilityStatus: "Available for Opportunities",
  heroSummary:
    "Building scalable, high-performance web and mobile experiences with modern JavaScript technologies.",
  aboutParagraphs: [
    "I'm a passionate software developer with 5+ years of experience building modern web and mobile applications. I enjoy transforming complex ideas into intuitive, accessible, and high-performance digital experiences.",
    "My expertise includes React, Next.js, React Native, TypeScript, and Node.js. I love exploring emerging technologies, solving challenging problems, and collaborating with teams to deliver products that make a meaningful impact.",
  ],
  highlights: [
    { label: "Experience", value: "5+ Years" },
    { label: "Location", value: "San Francisco, CA" },
    { label: "Focus", value: "Frontend Engineering & Mobile Development" },
    { label: "Open to Opportunities", value: "Yes" },
  ],
  location: "San Francisco, CA",
  email: "alex.morgan@example.com",
  profileImagePath:
    "https://images.unsplash.com/photo-1500648767791-00dcc994a43b",
  contactCtaText:
    "Have a project in mind or want to discuss an opportunity? Feel free to reach out.",
  socials: [
    { label: "GitHub", href: "https://github.com/example", platform: "github" },
    {
      label: "LinkedIn",
      href: "https://linkedin.com/in/example",
      platform: "linkedin",
    },
    { label: "Email", href: "mailto:alex.morgan@example.com", platform: "email" },
  ],
};
