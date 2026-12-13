import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { projects } from "@/content/site";

export function generateStaticParams() {
  return projects.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const project = projects.find((item) => item.slug === slug);
  if (!project) return {};
  return {
    title: project.title,
    description: project.summary,
    openGraph: {
      title: `${project.title} — Walid Ibne Hasan`,
      description: project.summary,
      images: project.image ? [{ url: project.image }] : [{ url: "/og.jpg" }],
    },
  };
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = projects.find((item) => item.slug === slug);
  if (!project) notFound();

  return (
    <main className={`case-page ${project.accent}`}>
      <header className="index-header case-header">
        <Link href="/" className="wordmark"><span>W/</span> WALID HASAN</Link>
        <Link href={`/#${project.stop}`} className="back-link">Back to the experience ←</Link>
      </header>

      <section className="case-hero">
        <div className="case-label"><span>{project.index}</span><p>{project.category}</p></div>
        <h1>{project.title}</h1>
        <p className="case-summary">{project.summary}</p>
        <div className="case-meta">
          <div><span>Role</span><b>{project.role}</b></div>
          <div><span>Period</span><b>{project.period}</b></div>
          <div><span>Stack</span><b>{project.stack.join(" · ")}</b></div>
        </div>
      </section>

      {project.image ? (
        <figure className="case-cover">
          <img src={project.image} alt={`${project.title} project`} />
          <figcaption>{project.shortTitle} / selected interface</figcaption>
        </figure>
      ) : (
        <div className="case-signal" aria-hidden="true">
          {Array.from({ length: 36 }, (_, index) => <i key={index} style={{ height: `${22 + ((index * 29) % 74)}%` }} />)}
        </div>
      )}

      <section className="case-body">
        <div className="case-body-label"><span>System narrative</span><b>{project.index} / {String(projects.length).padStart(2, "0")}</b></div>
        <div className="case-prose">
          {project.narrative.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </div>
      </section>

      {project.metrics?.length ? (
        <section className="case-metrics">
          {project.metrics.map((metric) => <div key={metric.label}><strong>{metric.value}</strong><span>{metric.label}</span></div>)}
        </section>
      ) : null}

      {project.gallery?.length ? (
        <section className="case-gallery">
          {project.gallery.map((image, index) => (
            <figure key={image}><img src={image} alt={`${project.title} view ${index + 1}`} /><figcaption>{String(index + 1).padStart(2, "0")}</figcaption></figure>
          ))}
        </section>
      ) : null}

      <section className="case-stack">
        <span>Technology</span>
        <div>{project.stack.map((item) => <b key={item}>{item}</b>)}</div>
      </section>

      <section className="case-links">
        <div><p>Continue exploring</p><h2>Open the system.</h2></div>
        <div>
          {project.links.map((link) => <a href={link.href} target="_blank" rel="noreferrer" key={link.label}>{link.label} ↗</a>)}
          <Link href={`/#${project.stop}`}>Back to the experience →</Link>
          <Link href="/work/">Project index →</Link>
        </div>
      </section>
    </main>
  );
}
