"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DeltaflowDemo } from "./DeltaflowDemo";
import { employment, profile, projects, technicalGroups } from "@/content/site";

const DataSpineCanvas = dynamic(
  () => import("./DataSpineCanvas").then((module) => module.DataSpineCanvas),
  { ssr: false },
);

const chapterIds = [
  "entry",
  "identity",
  "remote-integrity",
  "deltaflow",
  "codenerve",
  "automation",
  "ielts",
  "intelligence",
  "platforms",
  "contact",
] as const;

const chapterLabels = ["Entry", "Profile", "Remote Integrity", "Deltaflow", "CodeNerve", "Automation", "IELTS", "Data", "Platforms", "Contact"];

function ArrowIcon({ direction = "right" }: { direction?: "right" | "down" }) {
  return <span aria-hidden="true" className={`arrow-icon ${direction}`}>→</span>;
}

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="text-link">
      {children}<span aria-hidden="true">↗</span>
    </a>
  );
}

function MetricStrip({ items }: { items: { value: string; label: string }[] }) {
  return (
    <div className="metric-strip">
      {items.map((item) => (
        <div key={item.label} className="metric">
          <strong>{item.value}</strong>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

function Pipeline({ title, steps, code }: { title: string; steps: string[]; code: string }) {
  return (
    <article className="pipeline">
      <div className="pipeline-head"><span>{code}</span><h3>{title}</h3></div>
      <div className="pipeline-steps">
        {steps.map((step, index) => (
          <div className="pipeline-step" key={step}>
            <b>{String(index + 1).padStart(2, "0")}</b>
            <span>{step}</span>
            {index < steps.length - 1 ? <i /> : null}
          </div>
        ))}
      </div>
    </article>
  );
}

export function Experience() {
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState(0);
  const [canUseGL, setCanUseGL] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [ieltsMedia, setIeltsMedia] = useState(0);
  const [siteMedia, setSiteMedia] = useState(0);
  const frame = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const deltaflow = projects.find((item) => item.slug === "deltaflow")!;
  const remote = projects.find((item) => item.slug === "remote-integrity")!;
  const codenerve = projects.find((item) => item.slug === "codenerve")!;
  const ielts = projects.find((item) => item.slug === "ielts-desktop")!;
  const intelligence = projects.find((item) => item.slug === "data-intelligence")!;
  const shipped = projects.find((item) => item.slug === "shipped-platforms")!;

  const updateScroll = useCallback(() => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const nextProgress = Math.min(1, Math.max(0, window.scrollY / max));
    setProgress(nextProgress);

    let nearest = 0;
    let distance = Number.POSITIVE_INFINITY;
    chapterIds.forEach((id, index) => {
      const element = document.getElementById(id);
      if (!element) return;
      const current = Math.abs(element.getBoundingClientRect().top - window.innerHeight * 0.24);
      if (current < distance) {
        distance = current;
        nearest = index;
      }
    });
    setActive(nearest);
    frame.current = null;
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
    let webgl = false;
    try {
      const canvas = document.createElement("canvas");
      webgl = Boolean(canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true }));
    } catch {
      webgl = false;
    }
    const capabilityFrame = window.requestAnimationFrame(() => {
      setCanUseGL(!reduced && !saveData && webgl);
    });

    const onScroll = () => {
      if (frame.current === null) frame.current = window.requestAnimationFrame(updateScroll);
    };
    const initialScrollFrame = window.requestAnimationFrame(updateScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.cancelAnimationFrame(capabilityFrame);
      window.cancelAnimationFrame(initialScrollFrame);
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [updateScroll]);

  useEffect(() => {
    // canplay can fire before hydration attaches React's handler, so also check readyState here.
    const video = videoRef.current;
    if (!video) return;
    const markReady = () => setVideoReady(true);
    const readyFrame = video.readyState >= 3 ? window.requestAnimationFrame(markReady) : null;
    video.addEventListener("canplay", markReady);
    video.addEventListener("playing", markReady);
    return () => {
      if (readyFrame !== null) window.cancelAnimationFrame(readyFrame);
      video.removeEventListener("canplay", markReady);
      video.removeEventListener("playing", markReady);
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA", "BUTTON"].includes((event.target as HTMLElement)?.tagName)) return;
      if (event.key === "ArrowDown" || event.key === "PageDown") {
        event.preventDefault();
        scrollToChapter(Math.min(chapterIds.length - 1, active + 1));
      }
      if (event.key === "ArrowUp" || event.key === "PageUp") {
        event.preventDefault();
        scrollToChapter(Math.max(0, active - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  function scrollToChapter(index: number) {
    document.getElementById(chapterIds[index])?.scrollIntoView({ behavior: "smooth", block: "start" });
    setMenuOpen(false);
  }

  const ieltsGallery = ielts.gallery ?? [];
  const shippedGallery = shipped.gallery ?? [];
  const siteNames = ["Samara Farhin Sneha", "Bengal Port", "Saima's Vintage", "Khorki Darbar Sharif", "Sandhani"];
  const progressLabel = useMemo(() => `${String(active + 1).padStart(2, "0")} / ${String(chapterIds.length).padStart(2, "0")}`, [active]);

  return (
    <div className={`experience ${canUseGL ? "has-gl" : "flat-mode"}`}>
      <a href="#identity" className="skip-link">Skip cinematic introduction</a>
      {canUseGL ? <DataSpineCanvas progress={progress} active={active} /> : null}
      <div className="noise" aria-hidden="true" />
      <div className="vignette" aria-hidden="true" />

      <header className="site-header">
        <button className="wordmark" onClick={() => scrollToChapter(0)} aria-label="Return to beginning">
          <span>W/</span> WALID HASAN
        </button>
        <div className="header-status">
          <span className="live-dot" />
          <span>{chapterLabels[active]}</span>
          <b>{progressLabel}</b>
        </div>
        <nav className="desktop-nav" aria-label="Primary navigation">
          <button onClick={() => scrollToChapter(3)}>Work</button>
          <button onClick={() => scrollToChapter(1)}>Profile</button>
          <Link href="/work/">Index</Link>
          <button onClick={() => scrollToChapter(9)}>Contact</button>
        </nav>
        <button className="menu-button" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          {menuOpen ? "Close" : "Menu"}
        </button>
      </header>

      <div className={`mobile-menu ${menuOpen ? "open" : ""}`}>
        {chapterLabels.map((label, index) => (
          <button onClick={() => scrollToChapter(index)} key={label}><span>{String(index + 1).padStart(2, "0")}</span>{label}</button>
        ))}
      </div>

      <aside className="chapter-rail" aria-label="Experience chapters">
        <div className="rail-track"><i style={{ height: `${progress * 100}%` }} /></div>
        {chapterLabels.map((label, index) => (
          <button className={index === active ? "active" : ""} onClick={() => scrollToChapter(index)} key={label} aria-label={`Go to ${label}`}>
            <span>{String(index + 1).padStart(2, "0")}</span><em>{label}</em>
          </button>
        ))}
      </aside>

      <main>
        <section id="entry" className="chapter hero-chapter" data-chapter="00">
          <div className="hero-media">
            <picture>
              <source media="(max-width: 760px)" srcSet="/m/portrait/hero-mobile.webp" />
              <img src="/m/portrait/hero.webp" alt="Walid Ibne Hasan in the Data Spine" />
            </picture>
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
                            className={videoReady ? "ready" : ""}
            >
              <source media="(max-width: 760px)" src="/m/portrait/hero-mobile.mp4" type="video/mp4" />
              <source media="(min-width: 2000px)" src="/m/portrait/hero-2k.mp4" type="video/mp4" />
              <source src="/m/portrait/hero.mp4" type="video/mp4" />
            </video>
            <div className="hero-scrim" />
          </div>
          <div className="hero-copy">
            <p className="eyebrow"><span>00</span> Enter the system</p>
            <h1><span>Walid</span><span>Ibne Hasan</span></h1>
            <p className="hero-role"><span>Backend & Data Platform Engineer</span><i aria-hidden="true" /><b>Founder & CEO, CodeNerve</b></p>
            <div className="hero-lines">
              <span>Data Platform Engineer at Remote Integrity</span>
              <span>Python · FastAPI · PostgreSQL · AWS</span>
            </div>
            <button className="enter-button" onClick={() => scrollToChapter(1)}>
              Enter the pipeline <ArrowIcon direction="down" />
            </button>
          </div>
          <div className="hero-foot">
            <span>Bangladesh / US + EU hours</span>
            <span>Scroll · swipe · arrows</span>
          </div>
        </section>

        <section id="identity" className="chapter identity-chapter" data-chapter="01">
          <div className="chapter-grid identity-grid">
            <div className="section-intro sticky-copy">
              <p className="eyebrow"><span>01</span> Operating profile</p>
              <h2>I build the layer between <em>raw data</em> and decisions.</h2>
              <p className="lead">{profile.intro}</p>
              <div className="identity-actions">
                <Link className="primary-link" href="/work/">Explore the work <ArrowIcon /></Link>
                <a className="secondary-link" href={`mailto:${profile.email}`}>Get in touch</a>
              </div>
            </div>
            <div className="identity-stack">
              <article className="role-panel aqua-panel">
                <span>Current engineering role</span>
                <h3>Data Platform Engineer</h3>
                <p>Production systems, PostgreSQL performance, regulatory ETL, AWS infrastructure and secure multi-tenant delivery.</p>
                <b>REMOTE INTEGRITY</b>
              </article>
              <article className="role-panel amber-panel">
                <span>Company leadership</span>
                <h3>Founder & CEO</h3>
                <p>Building CodeNerve into a systems company for backend, data, automation, cloud and digital-product delivery.</p>
                <b>CODENERVE</b>
              </article>
              <div className="skill-ledger">
                {technicalGroups.map((group) => (
                  <div key={group.label}><span>{group.label}</span><p>{group.items}</p></div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="remote-integrity" className="chapter remote-chapter" data-chapter="02">
          <div className="project-kicker"><span>02</span><p>{remote.category}</p></div>
          <div className="remote-layout">
            <div className="remote-copy">
              <h2>Remote<br />Integrity</h2>
              <p className="project-summary">{remote.summary}</p>
              <div className="copy-columns">
                {remote.narrative.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              </div>
              <Link href={`/work/${remote.slug}/`} className="primary-link">Open case study <ArrowIcon /></Link>
            </div>
            <div className="remote-visual">
              <div className="map-grid" aria-hidden="true">
                {Array.from({ length: 48 }, (_, index) => <i key={index} className={index % 7 === 0 ? "hot" : ""} />)}
              </div>
              <div className="privacy-mask"><span>Production system</span><b>Client data withheld</b></div>
            </div>
          </div>
          {remote.metrics ? <MetricStrip items={remote.metrics} /> : null}
        </section>

        <section id="deltaflow" className="chapter delta-chapter" data-chapter="03">
          <div className="project-kicker"><span>03</span><p>{deltaflow.category}</p></div>
          <div className="delta-title-row">
            <div><h2>Delta<span>flow</span></h2><p>{deltaflow.summary}</p></div>
            <div className="project-links">
              {deltaflow.links.map((link) => <ExternalLink href={link.href} key={link.label}>{link.label}</ExternalLink>)}
              <Link href={`/work/${deltaflow.slug}/`} className="text-link">Case study <span>→</span></Link>
            </div>
          </div>
          <DeltaflowDemo />
          {deltaflow.metrics ? <MetricStrip items={deltaflow.metrics} /> : null}
        </section>

        <section id="codenerve" className="chapter codenerve-chapter" data-chapter="04">
          <div className="codenerve-image"><img src={codenerve.image} alt="CodeNerve website" /></div>
          <div className="codenerve-copy">
            <p className="eyebrow"><span>04</span> Company / leadership</p>
            <p className="founder-label">Walid Ibne Hasan · Founder & CEO</p>
            <h2>CODE<br />NERVE</h2>
            <p>{codenerve.summary}</p>
            <p>{codenerve.narrative[0]}</p>
            <div className="project-links">
              <ExternalLink href="https://www.codenerve.net/">Visit company</ExternalLink>
              <Link href={`/work/${codenerve.slug}/`} className="text-link">My role <span>→</span></Link>
            </div>
          </div>
        </section>

        <section id="automation" className="chapter automation-chapter" data-chapter="05">
          <div className="section-intro wide-intro">
            <p className="eyebrow"><span>05</span> Automation engine</p>
            <h2>Work that continues after the browser closes.</h2>
            <p className="lead">Scheduled media publishing, event-aware marketing operations and multi-stage performance reporting — designed for unattended, repeatable execution.</p>
          </div>
          <div className="pipelines">
            <Pipeline code="A/01" title="LiveShorts" steps={["Prepare daily short", "Generate metadata", "Authorize channel", "Upload + schedule"]} />
            <Pipeline code="A/02" title="HubSpot intent signal" steps={["Receive open event", "Reject bot / proxy", "Count real repeats", "Notify once"]} />
            <Pipeline code="A/03" title="VALD performance workflow" steps={["Select teams", "Capture metrics", "Remove duplicates", "Analyze + build report"]} />
          </div>
          <div className="automation-links">
            <ExternalLink href="https://github.com/Walid-IbneHasan/liveshorts">LiveShorts</ExternalLink>
            <ExternalLink href="https://github.com/Walid-IbneHasan/Hubspot-Email-Reopen-Notifier">HubSpot notifier</ExternalLink>
            <ExternalLink href="https://github.com/Walid-IbneHasan/VALD-Data-Scrapping-And-Workflow-Automation">VALD automation</ExternalLink>
          </div>
        </section>

        <section id="ielts" className="chapter ielts-chapter" data-chapter="06">
          <div className="project-kicker"><span>06</span><p>{ielts.category}</p></div>
          <div className="ielts-layout">
            <div className="ielts-copy">
              <h2>IELTS<br />Desktop</h2>
              <p className="project-summary">{ielts.summary}</p>
              <ul className="feature-list">
                <li>Admin and student operating modes</li>
                <li>Offline SQLite + LAN synchronization</li>
                <li>Signed examination packs</li>
                <li>Autosave, crash recovery and grading</li>
              </ul>
              <Link href={`/work/${ielts.slug}/`} className="primary-link">Open product case study <ArrowIcon /></Link>
            </div>
            <div className="product-display">
              <img src={ieltsGallery[ieltsMedia]} alt={`IELTS desktop application screen ${ieltsMedia + 1}`} />
              <div className="media-counter"><span>{String(ieltsMedia + 1).padStart(2, "0")}</span> / {String(ieltsGallery.length).padStart(2, "0")}</div>
              <div className="media-tabs">
                {ieltsGallery.map((image, index) => (
                  <button className={index === ieltsMedia ? "active" : ""} onClick={() => setIeltsMedia(index)} key={image} aria-label={`Show IELTS screen ${index + 1}`}><span>{index + 1}</span></button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="intelligence" className="chapter intelligence-chapter" data-chapter="07">
          <div className="data-copy">
            <p className="eyebrow"><span>07</span> Decision surfaces</p>
            <h2>Data becomes useful when someone can decide with it.</h2>
            <p className="project-summary">{intelligence.summary}</p>
            {intelligence.metrics ? <MetricStrip items={intelligence.metrics} /> : null}
          </div>
          <div className="dashboard-stage">
            <img src={intelligence.image} alt="US Sales Performance Power BI dashboard" />
            <div className="dashboard-callout one"><span>01</span><p>National view</p></div>
            <div className="dashboard-callout two"><span>02</span><p>State + industry drilldown</p></div>
            <div className="dashboard-callout three"><span>03</span><p>Decision-ready filters</p></div>
          </div>
        </section>

        <section id="platforms" className="chapter platforms-chapter" data-chapter="08">
          <div className="platform-head">
            <div><p className="eyebrow"><span>08</span> Selected shipped work</p><h2>Built for different worlds.</h2></div>
            <p>Architecture, international services, commerce, heritage and social impact — each system shaped around its own operating constraints.</p>
          </div>
          <div className="platform-viewer">
            <a href={shipped.links[siteMedia]?.href} target="_blank" rel="noreferrer" className="platform-image">
              <img src={shippedGallery[siteMedia]} alt={`${siteNames[siteMedia]} website`} />
              <span>Open live site ↗</span>
            </a>
            <div className="platform-list">
              {siteNames.map((name, index) => (
                <button className={index === siteMedia ? "active" : ""} onClick={() => setSiteMedia(index)} key={name}>
                  <span>{String(index + 1).padStart(2, "0")}</span><b>{name}</b><em>{index === siteMedia ? "Viewing" : "View"}</em>
                </button>
              ))}
            </div>
          </div>
          <Link href="/work/" className="primary-link">View complete project index <ArrowIcon /></Link>
        </section>

        <section id="contact" className="chapter contact-chapter" data-chapter="09">
          <div className="contact-media"><img src="/m/portrait/contact.webp" alt="Walid Ibne Hasan" /></div>
          <div className="contact-scrim" />
          <div className="contact-copy">
            <p className="eyebrow"><span>09</span> Build the next system</p>
            <h2>Let’s make the difficult part hold up.</h2>
            <p>Backend platforms, data systems, automation, cloud delivery and product engineering for teams working across the US, Canada and Europe.</p>
            <a className="contact-email" href={`mailto:${profile.email}`}>{profile.email}<span>↗</span></a>
            <div className="contact-links">
              <ExternalLink href={profile.github}>GitHub</ExternalLink>
              <ExternalLink href={profile.linkedin}>LinkedIn</ExternalLink>
              <ExternalLink href="https://www.codenerve.net/">CodeNerve</ExternalLink>
            </div>
          </div>
          <div className="career-strip">
            {employment.map((item) => (
              <div key={`${item.company}-${item.role}`}><span>{item.period}</span><b>{item.role}</b><p>{item.company}</p></div>
            ))}
          </div>
          <footer><span>© 2026 Walid Ibne Hasan</span><span>Designed as a living system.</span></footer>
        </section>
      </main>
    </div>
  );
}
