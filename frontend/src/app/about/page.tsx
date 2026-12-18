"use client";

import { useState } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Icon from "@/components/ui/Icon";

const techStack = [
  {
    name: "Python 3.13",
    icon: "code",
    category: "Backend Core",
    desc: "Type-safe asynchronous engine powering the Refinery pipeline.",
  },
  {
    name: "FastAPI Gateway",
    icon: "bolt",
    category: "API Layer",
    desc: "High-performance REST API supporting file streams & thread state.",
  },
  {
    name: "LangGraph Memory",
    icon: "account_tree",
    category: "Agent State",
    desc: "The answer graph (understand, retrieve, answer, verify), with chat memory kept in Postgres.",
  },
  {
    name: "Postgres + pgvector",
    icon: "database",
    category: "Storage and search",
    desc: "Documents, facts, chunks and vectors in one database, each account isolated by row-level security.",
  },
  {
    name: "Next.js 16",
    icon: "layers",
    category: "Frontend UI",
    desc: "Focus-first glassmorphic architecture built with React 19.",
  },
];

const archTabs = [
  {
    id: "triage",
    title: "1. Page-Level Routing",
    icon: "speed",
    detail:
      "Each page is read by its text layer when it has one, by a layout model when it holds tables, by OCR when it is a scan, and by a vision model only when the others fail; every page is logged with its engine, confidence, time and cost.",
  },
  {
    id: "extract",
    title: "2. Layout-Aware Extraction",
    icon: "table_chart",
    detail:
      "Preserves multi-column reading order and cell-level table relationships without structure collapse.",
  },
  {
    id: "chunk",
    title: "3. Logical Unit Chunking",
    icon: "segment",
    detail:
      "Splits text on the document's own sections and keeps the headings above each chunk, so search finds a figure with its context.",
  },
  {
    id: "audit",
    title: "4. Checked Answers",
    icon: "verified",
    detail:
      "Every number an answer states is matched against the evidence it cites, and each citation is boxed on the cell or paragraph that prints it. Audit Mode also removes any sentence without a citation.",
  },
];

export default function AboutPage() {
  const [activeTech, setActiveTech] = useState<string | null>(null);
  const [activeArch, setActiveArch] = useState<string>("triage");

  const currentArch = archTabs.find((a) => a.id === activeArch) || archTabs[0];

  return (
    <div className="min-h-screen bg-paper text-ink transition-colors">
      <Navbar />

      <main className="pt-28 pb-12 px-4 md:px-6 max-w-6xl mx-auto min-h-screen">
        {/* Bento Layout Hero */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Profile Card */}
          <div className="col-span-1 md:col-span-4 h-full">
            <div className="bg-sheet p-6 rounded-md border border-rule flex flex-col items-center text-center h-full hover:border-line transition-all">
              <div className="w-44 h-44 md:w-48 md:h-48 rounded-full overflow-hidden mb-6 border-4 border-ink/30 p-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="w-full h-full object-cover rounded-full"
                  alt="Liul Teshome — Systems Architect & Founder"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuCXXaYuH-XGg29hnT8g_s3v6H_PUCEgF7l1JjdryX4gRFtFRJk_au1de6Caq4Wgxmy1bzRDvQLsObtN6R_j6hmKT8yHf4p4WL0q69BqlWELpaY0ztshFOtLmg62qEhWaiAZ1DpgbbcSutPzi7A_FZDPwm7F19rby9tFEHNIXcBBZP6YM3ucWeZeUM7mFschQx3lapTnYRe006frxXv5QRvLryqQ2To9_npaS3Z24v2VzZ6Pdu6en6wGvl_o8inZP7NRJStMnqudQN5t"
                />
              </div>
              <h1 className="text-heading font-bold text-ink mb-1">
                Liul Teshome
              </h1>
              <p className="text-small font-bold text-ink mb-4">
                Systems Architect &amp; Founder
              </p>
              <div className="flex gap-4 justify-center mb-6">
                <a
                  className="w-9 h-9 rounded-full bg-well flex items-center justify-center text-ink hover:text-ink hover:bg-ink/8 transition-all"
                  href="mailto:liuljima1896@gmail.com"
                  aria-label="Email" title="Email"
                >
                  <Icon name="mail" size={18} />
                </a>
                <a
                  className="w-9 h-9 rounded-full bg-well flex items-center justify-center text-ink hover:text-ink hover:bg-ink/8 transition-all"
                  href="https://www.linkedin.com/in/liul-j-teshome"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="LinkedIn" title="LinkedIn"
                >
                  <Icon name="link" size={18} />
                </a>
                <a
                  className="w-9 h-9 rounded-full bg-well flex items-center justify-center text-ink hover:text-ink hover:bg-ink/8 transition-all"
                  href="https://github.com/Heban-7"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="GitHub" title="GitHub"
                >
                  <Icon name="terminal" size={18} />
                </a>
              </div>
              <p className="text-caption text-graphite leading-relaxed">
                Dedicated to bridging the gap between unstructured document chaos and enterprise-grade intelligence. Building the future of contextual reasoning.
              </p>
            </div>
          </div>

          {/* Mission Section */}
          <div className="col-span-1 md:col-span-8">
            <div className="bg-sheet p-12 rounded-md border border-rule h-full relative overflow-hidden flex flex-col justify-between">
              <div className="absolute top-0 right-0 w-64 h-64 opacity-5 pointer-events-none text-ink">
                <Icon name="architecture" size={120} />
              </div>
              <div>
                <span className="text-caption font-bold text-ink mb-1 block">
                  Architectural Pillars
                </span>
                <h2 className="text-heading md:text-heading font-bold text-ink leading-tight mb-6 max-w-2xl">
                  Solving Structure Collapse, Context Poverty, and Provenance Blindness.
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-md bg-paper border border-rule hover:border-ink/40 transition-all">
                  <div className="flex items-center gap-1 text-ink mb-1 font-bold text-caption">
                    <Icon name="grid_view" size={18} />
                    <span>Structure Collapse</span>
                  </div>
                  <p className="text-small text-graphite leading-relaxed">
                    Preventing table fragmentation and reading order destruction during PDF ingestion.
                  </p>
                </div>
                <div className="p-4 rounded-md bg-paper border border-rule hover:border-ink/40 transition-all">
                  <div className="flex items-center gap-1 text-ink mb-1 font-bold text-caption">
                    <Icon name="history_edu" size={18} />
                    <span>Context Poverty</span>
                  </div>
                  <p className="text-small text-graphite leading-relaxed">
                    Ensuring every query maintains persistent conversation state via LangGraph.
                  </p>
                </div>
                <div className="p-4 rounded-md bg-paper border border-rule hover:border-ink/40 transition-all">
                  <div className="flex items-center gap-1 text-ink mb-1 font-bold text-caption">
                    <Icon name="verified_user" size={18} />
                    <span>Provenance Blindness</span>
                  </div>
                  <p className="text-small text-graphite leading-relaxed">
                    Boxing each cited figure on the page that prints it, so a reader can check it in a second.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Technology Stack */}
          <div className="col-span-1 md:col-span-12 my-4">
            <div className="bg-sheet p-12 rounded-md border border-rule">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                  <h3 className="text-title font-bold text-ink">
                    The Intelligence Stack
                  </h3>
                  <p className="text-caption text-graphite">
                    Click any technology module below to inspect its system role.
                  </p>
                </div>
                <a
                  href="https://github.com/Heban-7/DocMind"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-ink text-caption font-bold hover:underline"
                >
                  <span>Explore Source Code</span>
                  <Icon name="arrow_forward" size={16} />
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
                {techStack.map((tech) => (
                  <button
                    key={tech.name}
                    onClick={() => setActiveTech(activeTech === tech.name ? null : tech.name)}
                    className={`p-4 rounded-md border transition-all text-left flex flex-col justify-between h-36 ${
                      activeTech === tech.name
                        ? "bg-ink text-on-ink border-ink"
                        : "bg-paper border-rule hover:border-line text-ink"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <Icon name={tech.icon} size={22} />
                      <span className="text-caption opacity-70">
                        {tech.category}
                      </span>
                    </div>
                    <div>
                      <h4 className="font-bold text-small mb-0.5">{tech.name}</h4>
                      <p className="text-caption opacity-80 line-clamp-2">{tech.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Interactive Pipeline Architecture Breakdown */}
          <div className="col-span-1 md:col-span-12 scroll-mt-24" id="pipeline">
            <div className="bg-sheet p-12 rounded-md border border-rule">
              <div className="mb-6">
                <span className="text-caption font-bold text-ink block mb-1">
                  Refinery Pipeline Interactive Tour
                </span>
                <h3 className="text-title font-bold text-ink">
                  How DocMind Processes Complex Documents
                </h3>
              </div>

              {/* Step Tabs */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-1 bg-well p-1 rounded-md mb-6 border border-rule">
                {archTabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveArch(tab.id)}
                    className={`flex items-center justify-center gap-1 py-2 px-4 rounded-md  text-caption transition-all ${
                      activeArch === tab.id
                        ? "bg-ink text-on-ink font-bold"
                        : "text-ink hover:text-ink"
                    }`}
                  >
                    <Icon name={tab.icon} size={16} />
                    <span>{tab.title}</span>
                  </button>
                ))}
              </div>

              {/* Step Detail Card */}
              <div className="p-6 rounded-md bg-paper border border-rule flex items-start gap-4">
                <div className="w-10 h-10 rounded-md bg-ink/8 text-ink flex items-center justify-center flex-shrink-0">
                  <Icon name={currentArch.icon} size={22} />
                </div>
                <div>
                  <h4 className="text-body font-bold text-ink mb-1">
                    {currentArch.title}
                  </h4>
                  <p className="text-small text-graphite leading-relaxed">
                    {currentArch.detail}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
