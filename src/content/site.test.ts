import { describe, expect, it } from "vitest";
import { profile, projects } from "./site";

describe("public portfolio content", () => {
  it("uses the approved public identity and leadership title", () => {
    expect(profile.title).toBe("Backend & Data Platform Engineer");
    expect(profile.roles).toContain("Founder & CEO of CodeNerve");
  });

  it("contains Remote Integrity and never exposes the replaced organization name", () => {
    const publicContent = JSON.stringify({ profile, projects });
    expect(publicContent).toContain("Remote Integrity");
    expect(publicContent).not.toMatch(/aqua\s*ware/i);
  });

  it("keeps project routes unique and complete", () => {
    const slugs = projects.map((project) => project.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs).toContain("deltaflow");
    expect(slugs).toContain("remote-integrity");
    expect(slugs).toContain("codenerve");
    expect(slugs).toContain("ielts-desktop");
  });
});
