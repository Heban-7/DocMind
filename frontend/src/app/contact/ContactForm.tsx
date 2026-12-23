"use client";

import { useState } from "react";

import Icon from "@/components/ui/Icon";
import { sendContactMessage } from "@/lib/api";

const TOPICS = ["A question", "A demo for my team", "Pricing or hosting", "A problem", "Something else"];

const field =
  "w-full rounded-md border border-line bg-sheet px-3.5 py-2.5 text-body text-ink placeholder:text-graphite/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25";
const label = "mb-1.5 block text-small font-bold text-ink";

/** The contact page's form: the message goes straight to DocMind's owner. */
export default function ContactForm() {
  const [form, setForm] = useState({ name: "", email: "", organisation: "", topic: TOPICS[0], message: "", website: "" });
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.message.trim().length < 10) {
      setError("Write a little more in the message: at least 10 characters.");
      return;
    }
    setState("sending");
    try {
      await sendContactMessage(form);
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The message was not sent. Please try again.");
      setState("idle");
    }
  };

  if (state === "sent") {
    return (
      <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-rule bg-sheet p-8 shadow-lift">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-tick-wash text-tick">
          <Icon name="check_circle" size={26} />
        </span>
        <h2 className="font-display text-heading font-bold text-ink">Message sent</h2>
        <p className="text-body text-graphite">
          Thank you{form.name.trim() ? `, ${form.name.trim().split(" ")[0]}` : ""}. The reply will come to{" "}
          <span className="font-bold text-ink">{form.email}</span>.
        </p>
        <button
          type="button"
          onClick={() => {
            setForm((f) => ({ ...f, message: "" }));
            setState("idle");
          }}
          className="text-small font-bold text-brand underline-offset-4 hover:underline"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-xl border border-rule bg-sheet p-6 shadow-lift sm:p-8" aria-labelledby="form-title">
      <h2 id="form-title" className="font-display text-heading font-bold text-ink">
        Send a message
      </h2>
      <p className="mt-1 mb-6 text-small text-graphite">It goes straight to the person who builds DocMind.</p>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="c-name" className={label}>
            Your name
          </label>
          <input id="c-name" required maxLength={120} autoComplete="name" value={form.name} onChange={set("name")} className={field} />
        </div>
        <div>
          <label htmlFor="c-email" className={label}>
            Email
          </label>
          <input
            id="c-email"
            type="email"
            required
            maxLength={200}
            autoComplete="email"
            value={form.email}
            onChange={set("email")}
            placeholder="name@company.com"
            className={field}
          />
        </div>
        <div>
          <label htmlFor="c-org" className={label}>
            Organisation <span className="font-normal text-graphite">(optional)</span>
          </label>
          <input id="c-org" maxLength={160} autoComplete="organization" value={form.organisation} onChange={set("organisation")} className={field} />
        </div>
        <div>
          <label htmlFor="c-topic" className={label}>
            About
          </label>
          <select id="c-topic" value={form.topic} onChange={set("topic")} className={field}>
            {TOPICS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="c-message" className={label}>
            Message
          </label>
          <textarea
            id="c-message"
            required
            minLength={10}
            maxLength={5000}
            rows={6}
            value={form.message}
            onChange={set("message")}
            placeholder="What would you like DocMind to read, or what can we help with?"
            className={`${field} resize-y`}
          />
        </div>
        {/* people never see this field; a form-filling robot does */}
        <div aria-hidden="true" className="absolute -left-full h-px w-px overflow-hidden">
          <label htmlFor="c-website">Website</label>
          <input id="c-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-5 flex items-start gap-2 rounded-md bg-query-wash px-3 py-2.5 text-small text-query">
          <Icon name="error" size={18} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-caption text-graphite">Your details are used only to reply to you.</p>
        <button
          type="submit"
          disabled={state === "sending"}
          className="inline-flex h-12 items-center gap-2 rounded-full bg-brand px-6 font-bold text-on-brand hover:bg-brand-strong disabled:opacity-60"
        >
          {state === "sending" ? <Icon name="progress_activity" size={18} className="animate-spin" /> : <Icon name="send" size={18} />}
          {state === "sending" ? "Sending" : "Send message"}
        </button>
      </div>
    </form>
  );
}
