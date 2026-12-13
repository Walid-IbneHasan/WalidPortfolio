export const dynamic = "force-static";

import { projects } from "@/content/site";

export default function sitemap() {
  return [
    { url: "https://walidhasan.net", lastModified: new Date(), priority: 1 },
    { url: "https://walidhasan.net/work/", lastModified: new Date(), priority: 0.9 },
    ...projects.map((project) => ({
      url: `https://walidhasan.net/work/${project.slug}/`,
      lastModified: new Date(),
      priority: project.featured ? 0.9 : 0.7,
    })),
  ];
}
