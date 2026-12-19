import {
  ArrowRight,
  Check,
  Layers3,
  SlidersHorizontal,
  ScanLine,
  ArrowUpRight,
} from "lucide-react";
import { Preview, ExampleLink } from "@/components/landing/preview";
import { Calculator } from "@/components/calculator/calculator";
import { models } from "@/features/pricing/catalog";
const faqs = [
  [
    "Is my data stored?",
    "Valid workloads are saved in this browser’s local storage, so you can return to them. No workload data is sent to a backend in Phase 1. Reset replaces your draft with a blank workload. Avoid entering sensitive information in workload names.",
  ],
  [
    "How accurate is this?",
    "The baseline uses your token volumes and published standard API rates. Actual invoices may include reasoning, tools, retries, taxes, regional premiums or negotiated discounts. Prices were checked on 19 December 2026; always confirm them before a purchasing decision.",
  ],
  [
    "Will a cheaper model work just as well?",
    "Not necessarily. The example compares token prices, not quality. Task-specific model recommendations and trade-offs are planned for Phase 3 and should be tested on your own evaluation set.",
  ],
  [
    "Do I need an API key or account?",
    "No. The Phase 1 calculator runs locally and needs neither an account nor an API key.",
  ],
  [
    "Can I share or email my report?",
    "Not yet. Saved reports, public links and email delivery are planned for Phase 5. Your current draft stays on this device.",
  ],
];
export default function Home() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="container nav">
          <a className="brand" href="#" aria-label="Prefix home">
            <span className="brand-mark" aria-hidden="true">
              ≋
            </span>
            prefix<span className="brand-dot">.</span>
          </a>
          <nav aria-label="Main navigation">
            <a href="#how-it-works">How it works</a>
            <a href="#calculator">Calculator</a>
            <a href="#methodology">Methodology</a>
          </nav>
          <a className="button nav-cta" href="#calculator">
            Analyze my costs <ArrowUpRight size={16} />
          </a>
        </div>
      </header>
      <main id="main">
        <section className="hero container">
          <div className="hero-copy">
            <div className="eyebrow hero-kicker">
              <span /> LESS GUESSWORK. MORE CLARITY.
            </div>
            <h1>
              Your AI bill
              <br />
              could be <span>smaller.</span>
            </h1>
            <p className="hero-description">
              Understand your LLM spend today. Build a clearer picture of where
              your next dollar goes.
            </p>
            <div className="hero-actions">
              <a className="button" href="#calculator">
                Analyze my costs <ArrowRight size={17} />
              </a>
              <ExampleLink />
            </div>
            <p className="trust">
              <Check size={15} /> Free to use <span>·</span> No login required{" "}
              <span>·</span> Your data stays local
            </p>
            <div className="hero-caption">
              <span>01 / THE FOUNDATION</span>
              <p>Spend less on AI. See exactly how.</p>
            </div>
          </div>
          <Preview />
        </section>
        <section className="provider-strip">
          <div className="container">
            <div>
              <span className="eyebrow">ONE CLEAR VIEW OF YOUR STACK</span>
              <p>Starting small. Building toward six providers.</p>
            </div>
            <div className="providers">
              <span className="active-provider">
                Anthropic <small>2 models live</small>
              </span>
              {[
                "OpenAI",
                "Google Gemini",
                "Mistral",
                "DeepSeek",
                "Groq / Together",
              ].map((p) => (
                <span key={p}>
                  {p}
                  <small>Planned</small>
                </span>
              ))}
            </div>
          </div>
        </section>
        <section className="section container" id="how-it-works">
          <div className="section-heading">
            <div>
              <span className="eyebrow">FROM USAGE TO UNDERSTANDING</span>
              <h2>A clearer bill, in three steps.</h2>
            </div>
            <p>
              No spreadsheets to untangle.
              <br />
              No black-box calculations.
            </p>
          </div>
          <div className="steps">
            {[
              {
                icon: Layers3,
                title: "Map your workloads",
                text: "Give each job a name, a model and its typical token usage.",
                label: "01 · AVAILABLE NOW",
              },
              {
                icon: ScanLine,
                title: "See your baseline",
                text: "Get monthly and annual costs, split into input and output.",
                label: "02 · AVAILABLE NOW",
              },
              {
                icon: SlidersHorizontal,
                title: "Find your next move",
                text: "Explore model fit, caching and other savings opportunities.",
                label: "03 · PLANNED FOR PHASE 3",
              },
            ].map(({ icon: Icon, title, text, label }) => (
              <article key={title}>
                <div className="step-top">
                  <Icon size={22} />
                  <span>{label}</span>
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>
        <div className="calculator-wrap">
          <div className="container">
            <Calculator />
          </div>
        </div>
        <section className="section container" id="opportunities">
          <div className="section-heading">
            <div>
              <span className="eyebrow">THE NEXT LAYER</span>
              <h2>Five ways to rethink spend.</h2>
            </div>
            <span className="pill">Planned · Phase 3</span>
          </div>
          <div className="opportunities">
            {[
              [
                "01",
                "Model fit",
                "Match the model to the task and quality you actually need.",
              ],
              [
                "02",
                "Prompt caching",
                "Reuse eligible prefixes with provider-specific cache pricing.",
              ],
              [
                "03",
                "Batch processing",
                "Trade turnaround time for lower rates on eligible jobs.",
              ],
              [
                "04",
                "Intelligent routing",
                "Send simpler requests to a smaller model when justified.",
              ],
              [
                "05",
                "Committed capacity",
                "Explore an explicitly assumed Meterline discount.",
              ],
            ].map(([n, title, text]) => (
              <article key={n}>
                <span>{n}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="methodology section" id="methodology">
          <div className="container methodology-grid">
            <div>
              <span className="eyebrow">SHOW YOUR WORK</span>
              <h2>
                Good math. <br />
                No magic.
              </h2>
              <p>
                Every estimate starts with your usage and a published price. You
                should be able to reproduce it yourself.
              </p>
              <p className="fine">
                USD, standard global API text rates. No discounts applied. These
                two active legacy models are a starter catalogue, not the
                complete current model lineup.
              </p>
            </div>
            <div>
              <div className="formula">
                <span>MONTHLY BASELINE</span>
                <code>
                  requests × ((input tokens × input rate)
                  <br /> + (output tokens × output rate)) / 1,000,000
                </code>
                <p>Annual estimate = monthly baseline × 12</p>
              </div>
              <div className="source-table">
                <div className="source-row source-head">
                  <span>Model</span>
                  <span>Input / Output¹</span>
                </div>
                {models.map((m) => (
                  <div key={m.id} className="source-row">
                    <div>
                      <a href={m.source} target="_blank" rel="noreferrer">
                        {m.name} ↗
                      </a>
                      <small>
                        <a
                          href={m.specificationsSource}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {m.contextLimit.toLocaleString("en-US")} context /{" "}
                          {m.outputLimit.toLocaleString("en-US")} output limit ↗
                        </a>
                      </small>
                    </div>
                    <b>
                      ${m.input} / ${m.output}
                    </b>
                  </div>
                ))}
                <p className="fine">
                  ¹ USD per million tokens. Checked 19 Dec 2026. Context
                  includes input and output. Include billable thinking in
                  output. Excludes tools, taxes, residency premiums and
                  negotiated pricing.
                </p>
              </div>
            </div>
          </div>
        </section>
        <section className="section container faq">
          <div>
            <span className="eyebrow">A FEW USEFUL ANSWERS</span>
            <h2>
              Before you <br />
              crunch the numbers.
            </h2>
          </div>
          <div>
            {faqs.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <span aria-hidden="true">+</span>
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="container footer">
        <div>
          <a className="brand" href="#">
            <span className="brand-mark" aria-hidden="true">
              ≋
            </span>
            prefix.
          </a>
          <p>Spend less on AI. See exactly how.</p>
        </div>
        <div>
          <span>A project by Meterline</span>
          <p>Fictional company · Assignment build · Phase 1</p>
        </div>
        <a href="#methodology">
          Built on transparent math <ArrowUpRight size={14} />
        </a>
      </footer>
    </>
  );
}
