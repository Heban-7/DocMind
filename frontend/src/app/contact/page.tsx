"use client";

import { useState } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Icon from "@/components/ui/Icon";

export default function ContactPage() {
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const copyToClipboard = (val: string, label: string) => {
    navigator.clipboard.writeText(val);
    setToastMessage(`Copied ${label} to clipboard!`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  return (
    <div className="min-h-screen bg-paper text-ink transition-colors">
      <Navbar />

      {/* Main Content Canvas */}
      <main className="pt-28 px-6 pb-12 min-h-screen flex flex-col items-center">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 bg-ink text-on-ink px-4 py-2 rounded-md text-caption font-bold flex items-center gap-1">
            <Icon name="done" size={18} />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Headline */}
        <div className="w-full max-w-reading mb-12 text-center md:text-left">
          <h1 className="text-heading md:text-display font-bold text-ink mb-1">
            Let&apos;s connect.
          </h1>
          <p className="text-small text-graphite">
            Questions about how DocMind works, a bug, or an idea? Open an issue on GitHub, or write to me directly.
          </p>
        </div>

        {/* Contact Layout */}
        <div className="w-full max-w-reading grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* GitHub issues: the one channel that is tracked in the open */}
          <div className="lg:col-span-8 bg-sheet border border-rule rounded-md p-12 space-y-4">
            <h2 className="font-bold text-title">Report a problem or ask a question</h2>
            <p className="text-small text-graphite">
              Issues on GitHub are public and searchable, so an answer helps the next person too. Please include the
              document type, what you asked, and what you expected; leave out anything confidential.
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href="https://github.com/Heban-7/DocMind/issues/new"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 bg-ink text-on-ink px-4 py-2 rounded-md text-small font-bold hover:opacity-90"
              >
                <Icon name="bug_report" size={18} />
                Open an issue
              </a>
              <a
                href="https://github.com/Heban-7/DocMind/issues"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 border border-line px-4 py-2 rounded-md text-small hover:border-ink"
              >
                See open issues
              </a>
            </div>
          </div>

          {/* Side Info */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-sheet border border-rule rounded-md p-6">
              <h3 className="text-caption font-bold text-graphite mb-4">
                Direct Channels
              </h3>
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => copyToClipboard("liuljima1896@gmail.com", "email address")}
                  className="flex items-center justify-between p-4 rounded-md bg-paper hover:bg-well border border-rule transition-all text-left group"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-md bg-ink/8 text-ink flex items-center justify-center">
                      <Icon name="mail" size={18} />
                    </div>
                    <div>
                      <span className="text-caption font-bold block text-ink">Email</span>
                      <span className="text-caption text-graphite truncate block max-w-35">
                        liuljima1896@gmail.com
                      </span>
                    </div>
                  </div>
                </button>

                <a
                  href="https://www.linkedin.com/in/liul-j-teshome"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between p-4 rounded-md bg-paper hover:bg-well border border-rule transition-all text-left group"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-md bg-ink/8 text-ink flex items-center justify-center">
                      <Icon name="link" size={18} />
                    </div>
                    <div>
                      <span className="text-caption font-bold block text-ink">LinkedIn</span>
                      <span className="text-caption text-graphite block">
                        liul-j-teshome
                      </span>
                    </div>
                  </div>
                  <Icon name="open_in_new" size={14} className="text-graphite group-hover:text-ink" />
                </a>

                <a
                  href="https://x.com/linnet_ai"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between p-4 rounded-md bg-paper hover:bg-well border border-rule transition-all text-left group"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-md bg-ink/8 text-ink flex items-center justify-center">
                      <Icon name="brand_awareness" size={18} />
                    </div>
                    <div>
                      <span className="text-caption font-bold block text-ink">Twitter / X</span>
                      <span className="text-caption text-graphite block">
                        @linnet_ai
                      </span>
                    </div>
                  </div>
                  <Icon name="open_in_new" size={14} className="text-graphite group-hover:text-ink" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
