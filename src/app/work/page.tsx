import type { Metadata } from "next";
import Link from "next/link";
import { projects } from "@/content/site";

export const metadata: Metadata = {
  title: "Selected Work",
  description: "Selected backend, data-platform, automation, desktop and full-stack engineering work by Walid Ibne Hasan.",
};

export default function WorkIndex() {
  return (
    <main className="work-index">
      <header className="index-header">
        <Link href="/" className="wordmark"><span>W/</span> WALID HASAN</Link>
        <Link href="/" className="back-link">Return to experience ←</Link>
      </header>
      <section className="index-intro">
        <p className="eyebrow"><span>INDEX</span> Selected systems</p>
        <h1>Work that runs,<br />recovers and ships.</h1>
        <p>Case studies across database systems, environmental data, company building, desktop products, automation, analytics and public platforms.</p>
      </section>
      <section className="project-index-list">
        {projects.map((project) => (
          <Link href={`/work/${project.slug}/`} className={`project-index-row ${project.accent}`} key={project.slug}>
            <span>{project.index}</span>
            <div><small>{project.category}</small><h2>{project.title}</h2></div>
            <p>{project.summary}</p>
            <b>Open →</b>
          </Link>
        ))}
      </section>
      <footer className="index-footer">
        <span>Walid Ibne Hasan</span><a href="mailto:walid.ibne.hasan10@gmail.com">walid.ibne.hasan10@gmail.com</a>
      </footer>
    </main>
  );
}
