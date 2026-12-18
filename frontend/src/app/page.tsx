"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { useAuth } from "@/context/AuthContext";
import Icon from "@/components/ui/Icon";

const capabilities = [
  {
    title: "Page-by-Page Reading & Cost-Aware Routing",
    desc: "Each page is read the cheapest way that works: its text layer, a layout model for tables, OCR for scans, and a vision model only for pages the others fail on. Every page is logged with its engine, confidence, time and cost.",
    img: "/AutomatedDocumentTriageAndCost-Optimized Routing.png",
    alt: "Automated Document Triage",
  },
  {
    title: "Layout-Aware Table & Multi-Column Extraction",
    desc: "Precision extraction of complex tabular data and multi-column layouts, preserving structural integrity and cell-level relationships.",
    img: "/Layout-AwareTableAndMulti-ColumnExtraction.png",
    alt: "Table Extraction",
  },
  {
    title: "Context-Aware Semantic Chunking (Logical Units)",
    desc: "Chunks follow the document's own sections and keep their headings as context, and search combines meaning with exact words.",
    img: "/Context-AwareSemanticChunking(LogicalDocumentUnits).png",
    alt: "Semantic Chunking",
  },
  {
    title: "Hierarchical PageIndex Tree Traversal",
    desc: "Navigate massive documents via a structured index tree, enabling rapid discovery of nested sections and cross-referenced appendices.",
    img: "/HierarchicalPageIndexTreeTraversal.png",
    alt: "PageIndex Tree",
  },
  {
    title: "Structured FactTable & SQL Query Execution",
    desc: "Table figures are stored as typed facts with sign, scale and period, so totals and changes are computed by the database instead of guessed by a model.",
    img: "/Structured_FactTableAndSQLQueryExecution.png",
    alt: "FactTable",
  },
  {
    title: "Audit Mode and a Number Checker",
    desc: "Every number in an answer is matched against the evidence it cites; a sentence whose figure the evidence does not hold is removed. In Audit Mode, any sentence without a citation is removed too.",
    img: "/Zero-TrustAuditMode(Anti-HallucinationGuardrail).png",
    alt: "Zero-Trust Audit",
  },
  {
    title: "Spatial Provenance & Bounding Box Citations",
    desc: "Open a citation and the page opens with a box on the table cell or paragraph that prints the figure, not just a page number.",
    img: "/SpatialProvenanceAndBoundingBoxCitations.png",
    alt: "Spatial Provenance",
  },
  {
    title: "Multi-Document Federated Search & Context",
    desc: "Search across your entire library simultaneously while maintaining a persistent conversational context for deep, multi-source analysis.",
    img: "/Multi-DocumentFederatedSearchAndConversationalMemory.png",
    alt: "Federated Search",
  },
];

const advantages = [
  { icon: "account_tree", title: "Page-Level Routing", desc: "Text layer, layout model, OCR or vision, chosen per page and logged with its cost." },
  { icon: "segment", title: "Context-Aware Chunking", desc: "Preserves financial tables and complex multi-column reading orders intact." },
  { icon: "verified", title: "Checked Citations", desc: "Every figure is matched to its evidence and boxed on the page that prints it." },
];

const heroImages = [
  {
    src: "https://lh3.googleusercontent.com/aida-public/AB6AXuCK3ChtdvMBnB-2jTMAALqplO__6ZA21fe2od35atzWrIg23Zp2KOjPY_hHmNePGqMcdCLxHlSIqPsZdK6rFcYrwMinK62WeEN0NTHUvRF4iDSZxM41Yslm2e5l6rTFU1U5k-KnEMkaE6w5Bs9aNvTlJBXIZY-I7blLErZLSDWvxMe3D7jDeRlXmYCnDgIAc1RqNagRs2PB596VPxxp1_YzbQQOQV124yh7Q-5eiRUTvnrmrY5K6ZGZC9CXlbQ3xO66J77WSnHs4WOZ",
    alt: "DocMind Intelligence Workspace",
  },
  {
    src: "/DocMind Homepage.png",
    alt: "DocMind Enterprise Document Refinery",
  },
];

export default function LandingPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [currentHeroIndex, setCurrentHeroIndex] = useState(0);

  // no autoplay: slides change only when the reader asks (WCAG 2.2.2)

  const handleTryRefinery = () => {
    if (isAuthenticated) {
      router.push("/dashboard");
    } else {
      router.push("/login?redirect=/dashboard");
    }
  };

  return (
    <>
     <Navbar />

      <main className="pt-32 relative z-10 w-full">
        {/* ── Hero Section ── */}
        <section className="max-w-7xl mx-auto px-6 text-center mb-12" id="hero-section">
          <div className="inline-flex items-center gap-2 px-4 py-1 rounded-sm border border-rule bg-sheet mb-6">
            <span className="text-small text-ink">
              DocMind: Talk to your Document.
            </span>
          </div>
          <div>
            <h1 className="text-heading sm:text-display font-bold text-ink max-w-4xl mx-auto mb-6">
              Transform Unstructured Document Chaos into Auditable Intelligence.
            </h1>
            <p className="text-title text-graphite max-w-2xl mx-auto mb-12">
              An agentic AI pipeline that ingests complex PDFs, financial reports, and scanned files with spatial provenance and zero-trust verification.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                onClick={handleTryRefinery}
                className="bg-ink text-on-ink h-12 px-6 rounded-md text-body font-bold flex items-center gap-2 hover:bg-ink/85"
              >
                Try the Refinery
                <Icon name="arrow_forward" />
              </button>
              <Link
                href="/about#pipeline"
                className="border border-line bg-sheet text-ink h-12 px-6 rounded-md text-body font-bold hover:bg-well flex items-center"
              >
                View Architecture
              </Link>
            </div>

            {/* Horizontal Interchangeable Hero Carousel */}
            <div className="mt-12 max-w-5xl mx-auto relative group">
              <div className="rounded-md overflow-hidden border border-rule">
                <div
                  className="flex transition-transform duration-700 ease-in-out w-full"
                  style={{ transform: `translateX(-${currentHeroIndex * 100}%)` }}
                >
                  {heroImages.map((img, idx) => (
                    <div key={idx} className="w-full flex-shrink-0 relative aspect-[16/9]" aria-hidden={idx !== currentHeroIndex}>
                      <Image
                        alt={img.alt}
                        className="w-full h-full object-cover"
                        src={img.src}
                        width={1280}
                        height={720}
                        unoptimized
                        priority={idx === 0}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Slide Indicator Dots */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center bg-black/60 px-1 rounded-full z-20 border border-white/20">
                {heroImages.map((_, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => setCurrentHeroIndex(idx)}
                    aria-label={`Slide ${idx + 1} of ${heroImages.length}`}
                    aria-current={idx === currentHeroIndex ? "true" : undefined}
                    className="h-7 min-w-7 px-1 flex items-center justify-center cursor-pointer"
                  >
                    <span
                      aria-hidden="true"
                      className={`block h-2 rounded-full transition-all ${
                        idx === currentHeroIndex ? "bg-white w-6" : "bg-white/50 hover:bg-white w-2"
                      }`}
                    />
                  </button>
                ))}
              </div>

              {/* Prev / Next Slide Controls */}
              <button
                onClick={() => setCurrentHeroIndex((prev) => (prev === 0 ? heroImages.length - 1 : prev - 1))}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 hover:bg-black/75 text-white flex items-center justify-center transition-all z-20 cursor-pointer border border-white/10"
                aria-label="Previous Slide"
              >
                <Icon name="chevron_left" size={22} />
              </button>
              <button
                onClick={() => setCurrentHeroIndex((prev) => (prev + 1) % heroImages.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 hover:bg-black/75 text-white flex items-center justify-center transition-all z-20 cursor-pointer border border-white/10"
                aria-label="Next Slide"
              >
                <Icon name="chevron_right" size={22} />
              </button>
            </div>
          </div>
        </section>

        {/* ── GitHub Banner ── */}
        <section className="w-full mb-12">
          <a
            className="block w-full bg-ink text-on-ink hover:bg-ink/90 py-6"
            href="https://github.com/Heban-7/DocMind"
            target="_blank"
            rel="noreferrer"
          >
            <div className="max-w-7xl mx-auto px-6 flex items-center justify-center gap-4">
              <svg aria-hidden="true" className="w-8 h-8 fill-current" viewBox="0 0 24 24">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
              </svg>
              <span className="text-title md:text-heading font-bold">
                100% Open Source: Fork &amp; Contribute on GitHub
              </span>
              <Icon name="arrow_forward" />
            </div>
          </a>
        </section>

        {/* ── Key Advantages ── */}
        <section className="max-w-7xl mx-auto px-6 py-12 mb-12">
          <div className="text-center mb-12">
            <h2 className="text-heading sm:text-display font-bold text-ink mb-4">
              Key Advantages
            </h2>
         </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {advantages.map((a) => (
              <div
                key={a.title}
                className="bg-sheet p-6 rounded-md border border-rule"
              >
                <div className="w-12 h-12 bg-well rounded-md flex items-center justify-center mb-4">
                  <Icon name={a.icon} className="text-ink" />
                </div>
                <h3 className="text-title font-bold text-ink mb-2">
                  {a.title}
                </h3>
                <p className="text-graphite">{a.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── Core Engine Capabilities ── */}
        <section className="max-w-7xl mx-auto px-6 py-12 space-y-24">
          <div className="text-center mb-12">
            <h2 className="text-heading sm:text-display font-bold text-ink mb-4">
              Core Engine Capabilities
            </h2>
         </div>
          {capabilities.map((cap, i) => (
            <div
              key={cap.title}
              className={`flex flex-col ${
                i % 2 === 0 ? "md:flex-row" : "md:flex-row-reverse"
              } items-center gap-12`}
            >
              {/* Full Size Image Container */}
              <div className="w-full md:w-1/2 rounded-md overflow-hidden border border-rule p-2 bg-well">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt={cap.alt}
                  className="w-full h-auto object-contain rounded-md block max-h-105 mx-auto"
                  src={cap.img}
                />
              </div>

              {/* Capability Description & Title (Note made smaller and cleaner) */}
              <div className={`w-full md:w-1/2 ${i % 2 === 0 ? "md:pl-12" : "md:pr-12"}`}>
                <h3 className="text-title md:text-heading text-ink mb-4 font-bold">
                  {cap.title}
                </h3>
                <p className="text-graphite text-body md:text-title">
                  {cap.desc}
                </p>
              </div>
            </div>
          ))}
        </section>
      </main>

      <Footer />
    </>
  );
}
