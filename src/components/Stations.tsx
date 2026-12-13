"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { DeltaflowDemo } from "./DeltaflowDemo";
import { automations, employment, languages, platforms, profile, projects, remoteLog, technicalGroups } from "@/content/site";

export type Zoom = { src: string; alt: string } | null;
type Nav = { onPrev: () => void; onNext: () => void };
type Common = Nav & { onZoom: (zoom: Zoom) => void };

const project = (slug: string) => projects.find((item) => item.slug === slug)!;

function Metrics({ items }: { items?: { value: string; label: string }[] }) {
  if (!items?.length) return null;
  return (
    <div className="f-metrics">
      {items.map((item) => (
        <div key={item.label}><strong>{item.value}</strong><span>{item.label}</span></div>
      ))}
    </div>
  );
}

function Out({ href, children }: { href: string; children: ReactNode }) {
  return <a className="f-link" href={href} target="_blank" rel="noreferrer">{children}<span aria-hidden="true"> ↗</span></a>;
}

/** The holographic panel every station opens. */
export function Panel({
  index, kicker, title, accent = "aqua", caseHref, onPrev, onNext, nextLabel = "Continue", children,
}: Nav & {
  index: number; kicker: string; title: ReactNode; accent?: "aqua" | "amber"; caseHref?: string; nextLabel?: string; children: ReactNode;
}) {
  return (
    <div className={`f-panel ${accent}`}>
      <div className="f-panel-head">
        <span className="f-panel-index">{String(index).padStart(2, "0")}</span>
        <span className="f-panel-kicker">{kicker}</span>
        <i aria-hidden="true" />
      </div>
      <div className="f-panel-body">
        <h2>{title}</h2>
        {children}
      </div>
      <div className="f-panel-foot">
        <button type="button" className="f-step back" onClick={onPrev}><span aria-hidden="true">←</span> Back</button>
        {caseHref ? <Link className="f-link" href={caseHref}>Case study <span aria-hidden="true">→</span></Link> : <span />}
        <button type="button" className="f-step next" onClick={onNext}>{nextLabel} <span aria-hidden="true">→</span></button>
      </div>
    </div>
  );
}

export function RemoteStation(nav: Nav) {
  const item = project("remote-integrity");
  const [open, setOpen] = useState(0);
  return (
    <Panel index={2} kicker="Current role · Data Platform Engineer" title="Remote Integrity" caseHref={`/work/${item.slug}/`} {...nav}>
      <p className="f-lead">{item.summary}</p>
      <div className="f-log" role="list">
        {remoteLog.map((entry, index) => (
          <div className={`f-log-row ${open === index ? "open" : ""}`} role="listitem" key={entry.tag}>
            <button type="button" onClick={() => setOpen(index)} aria-expanded={open === index}>
              <span>{entry.tag}</span>
              <b>{entry.before}</b>
              <em>{entry.after}</em>
            </button>
            <p>{entry.detail}</p>
          </div>
        ))}
      </div>
      <Metrics items={item.metrics} />
    </Panel>
  );
}

export function DeltaStation(nav: Nav) {
  const item = project("deltaflow");
  return (
    <Panel index={3} kicker="Flagship · Database systems" title={<>Delta<span className="f-accent">flow</span></>} caseHref={`/work/${item.slug}/`} {...nav}>
      <p className="f-lead">{item.summary}</p>
      <p className="f-note">Live model below: insert or cancel an order and watch one change move through the stream into the result table.</p>
      <DeltaflowDemo />
      <Metrics items={item.metrics} />
      <div className="f-links">{item.links.map((link) => <Out href={link.href} key={link.label}>{link.label}</Out>)}</div>
    </Panel>
  );
}

export function CodeNerveStation(nav: Nav) {
  const item = project("codenerve");
  return (
    <Panel index={4} kicker="Company · Leadership" title="CodeNerve" accent="amber" caseHref={`/work/${item.slug}/`} {...nav}>
      <p className="f-founder">Walid Ibne Hasan · Founder &amp; CEO</p>
      <p className="f-lead">{item.summary}</p>
      <div className="f-split">
        <div>
          <p>{item.narrative[0]}</p>
          <p>{item.narrative[1]}</p>
          <div className="f-chips">{["Backend platforms", "Data pipelines", "Automation", "Cloud", "Web experiences"].map((chip) => <span key={chip}>{chip}</span>)}</div>
        </div>
        <a className="f-shot" href="https://www.codenerve.net/" target="_blank" rel="noreferrer">
          <img src={item.image} alt="CodeNerve website" loading="lazy" />
          <span>codenerve.net ↗</span>
        </a>
      </div>
    </Panel>
  );
}

export function AutomationStation({ onZoom, ...nav }: Common) {
  const [tab, setTab] = useState(0);
  const [step, setStep] = useState(0);
  const current = automations[tab];
  useEffect(() => {
    const timer = window.setInterval(() => setStep((value) => (value + 1) % current.steps.length), 1300);
    return () => window.clearInterval(timer);
  }, [current.steps.length]);
  return (
    <Panel index={5} kicker="Automation · Unattended systems" title="Work that runs itself" caseHref="/work/workflow-automation/" {...nav}>
      <div className="f-tabs" role="tablist">
        {automations.map((item, index) => (
          <button type="button" role="tab" aria-selected={tab === index} className={tab === index ? "on" : ""} key={item.code} onClick={() => { setTab(index); setStep(0); }}>
            <span>{item.code}</span>{item.title}
          </button>
        ))}
      </div>
      <div className="f-auto">
        <div>
          <p className="f-lead">{current.summary}</p>
          <ol className="f-pipeline">
            {current.steps.map((label, index) => (
              <li className={index === step ? "live" : index < step ? "done" : ""} key={label}>
                <b>{String(index + 1).padStart(2, "0")}</b><span>{label}</span>
              </li>
            ))}
          </ol>
        </div>
        <figure>
          <button type="button" className="f-screen" onClick={() => onZoom({ src: current.shot, alt: current.alt })} aria-label="Enlarge screenshot">
            <img src={current.shot} alt={current.alt} loading="lazy" />
            <span>Enlarge ⤢</span>
          </button>
          <figcaption>{current.caption}</figcaption>
        </figure>
      </div>
      <p className="f-detail">{current.detail}</p>
      <div className="f-links"><Out href={current.link.href}>{current.link.label}</Out></div>
    </Panel>
  );
}

export function IeltsStation({ onZoom, ...nav }: Common) {
  const item = project("ielts-desktop");
  const gallery = item.gallery ?? [];
  const labels = ["Admin dashboard", "Listening exam", "Drag and drop", "Completion", "Settings"];
  const [shot, setShot] = useState(0);
  return (
    <Panel index={6} kicker="Desktop product · Offline first" title="IELTS Desktop" caseHref={`/work/${item.slug}/`} {...nav}>
      <p className="f-lead">{item.summary}</p>
      <button type="button" className="f-screen" onClick={() => onZoom({ src: gallery[shot], alt: `IELTS Desktop: ${labels[shot]}` })} aria-label="Enlarge screenshot">
        <img src={gallery[shot]} alt={`IELTS Desktop: ${labels[shot]}`} loading="lazy" />
        <span>Enlarge ⤢</span>
      </button>
      <div className="f-tabs small">
        {gallery.map((image, index) => (
          <button type="button" className={shot === index ? "on" : ""} key={image} onClick={() => setShot(index)}>{labels[index]}</button>
        ))}
      </div>
      <div className="f-chips">{["Tauri + Rust", "React", "SQLite", "LAN sync", "Signed exam packs"].map((chip) => <span key={chip}>{chip}</span>)}</div>
    </Panel>
  );
}

export function IntelligenceStation({ onZoom, ...nav }: Common) {
  const item = project("data-intelligence");
  return (
    <Panel index={7} kicker="Analytics · Power BI" title="Data Intelligence" caseHref={`/work/${item.slug}/`} {...nav}>
      <p className="f-lead">{item.summary}</p>
      <button type="button" className="f-screen" onClick={() => onZoom({ src: item.image!, alt: "U.S. Sales Performance dashboard in Power BI" })} aria-label="Enlarge dashboard">
        <img src={item.image} alt="U.S. Sales Performance dashboard in Power BI" loading="lazy" />
        <span>Enlarge ⤢</span>
      </button>
      <Metrics items={item.metrics} />
    </Panel>
  );
}

export function PlatformsStation(nav: Nav) {
  const [site, setSite] = useState(0);
  const current = platforms[site];
  return (
    <Panel index={8} kicker="Full-stack delivery · Live sites" title="Shipped Platforms" caseHref="/work/shipped-platforms/" {...nav}>
      <div className="f-sites">
        <a className="f-shot wide" href={current.href} target="_blank" rel="noreferrer">
          <img src={current.image} alt={`${current.name} website`} loading="lazy" />
          <span>Open live site ↗</span>
        </a>
        <div className="f-site-list">
          {platforms.map((item, index) => (
            <button type="button" className={site === index ? "on" : ""} key={item.name} onClick={() => setSite(index)}>
              <span>{String(index + 1).padStart(2, "0")}</span><b>{item.name}</b><em>{item.kind}</em>
            </button>
          ))}
        </div>
      </div>
    </Panel>
  );
}

export function ContactStation({ onPrev, onRestart }: { onPrev: () => void; onRestart: () => void }) {
  return (
    <Panel index={9} kicker="Contact · Build the next system" title="Let’s make the difficult part hold up." onPrev={onPrev} onNext={onRestart} nextLabel="Back to start">
      <figure className="f-portrait">
        <img src="/m/portrait/walid.webp" alt="Walid Ibne Hasan" width={560} height={840} loading="lazy" />
      </figure>
      <p className="f-lead">Backend platforms, data systems, automation and cloud delivery for teams across the US, Canada and Europe.</p>
      <a className="f-email" href={`mailto:${profile.email}`}>{profile.email}<span aria-hidden="true"> ↗</span></a>
      <div className="f-links">
        <Out href={profile.github}>GitHub</Out>
        <Out href={profile.linkedin}>LinkedIn</Out>
        <Out href="https://www.codenerve.net/">CodeNerve</Out>
        <Link className="f-link" href="/work/">Project index <span aria-hidden="true">→</span></Link>
      </div>
      <div className="f-career">
        {employment.map((item) => (
          <div key={`${item.company}-${item.role}`}><span>{item.period}</span><b>{item.role}</b><em>{item.company}</em></div>
        ))}
      </div>
      <div className="f-ledger">
        {technicalGroups.map((group) => (
          <div key={group.label}><span>{group.label}</span><p>{group.items}</p></div>
        ))}
        {languages.map((group) => (
          <div className="wide" key={group.label}><span>{group.label}</span><p>{group.items}</p></div>
        ))}
      </div>
    </Panel>
  );
}

export function Lightbox({ zoom, onClose }: { zoom: Zoom; onClose: () => void }) {
  useEffect(() => {
    if (!zoom) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom, onClose]);
  if (!zoom) return null;
  return (
    <div className="f-lightbox" role="dialog" aria-modal="true" aria-label={zoom.alt} onClick={onClose}>
      <img src={zoom.src} alt={zoom.alt} />
      <button type="button" onClick={onClose}>Close ✕</button>
    </div>
  );
}
