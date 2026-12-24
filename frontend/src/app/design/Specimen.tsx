"use client";

import { useState, type ReactNode } from "react";

import Button, { ButtonLink } from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import { EvidenceBox, EvidenceMark } from "@/components/ui/Evidence";
import Icon from "@/components/ui/Icon";
import IconButton from "@/components/ui/IconButton";
import Menu from "@/components/ui/Menu";
import Modal from "@/components/ui/Modal";
import Panel from "@/components/ui/Panel";
import SegmentedControl from "@/components/ui/SegmentedControl";
import Skeleton from "@/components/ui/Skeleton";
import StatusTag from "@/components/ui/StatusTag";
import Table, { Td, Th } from "@/components/ui/Table";
import Toast from "@/components/ui/Toast";
import Toggle from "@/components/ui/Toggle";

const COLOURS: { token: string; light: string; dark: string; use: string; swatch: string }[] = [
  { token: "paper", light: "#F3F6FF", dark: "#07143C", use: "Page ground", swatch: "bg-paper" },
  { token: "sheet", light: "#FFFFFF", dark: "#0C2263", use: "Panels, dialogs", swatch: "bg-sheet" },
  { token: "well", light: "#E4EBFD", dark: "#15368F", use: "Sunken areas, hover", swatch: "bg-well" },
  { token: "ink", light: "#07143C", dark: "#FFF6E0", use: "Text", swatch: "bg-ink" },
  { token: "graphite", light: "#45547F", dark: "#B9CAF5", use: "Secondary text, icons", swatch: "bg-graphite" },
  { token: "line", light: "#6B7EB3", dark: "#5F86E0", use: "Borders of controls", swatch: "bg-line" },
  { token: "rule", light: "#D2DCF6", dark: "#274A9F", use: "Hairlines between data", swatch: "bg-rule" },
  { token: "brand", light: "#1D47B5", dark: "#F5C04E", use: "Links, focus, the selected item", swatch: "bg-brand" },
  { token: "action", light: "#F5C04E", dark: "#F5C04E", use: "What you press", swatch: "bg-action" },
  { token: "ask", light: "#1D47B5", dark: "#1D47B5", use: "A question somebody asked", swatch: "bg-ask" },
  { token: "highlight", light: "#FFD25C", dark: "#FFD25C", use: "Evidence only", swatch: "bg-highlight" },
  { token: "tick", light: "#0F6B4A", dark: "#74DCB0", use: "A figure that matched", swatch: "bg-tick" },
  { token: "query", light: "#B3261E", dark: "#FFB4A8", use: "A failed check, an error", swatch: "bg-query" },
];

const SIZES: { cls: string; name: string; px: number }[] = [
  { cls: "text-display", name: "display", px: 40 },
  { cls: "text-heading", name: "heading", px: 28 },
  { cls: "text-title", name: "title", px: 20 },
  { cls: "text-body", name: "body", px: 16 },
  { cls: "text-small", name: "small", px: 14 },
  { cls: "text-caption", name: "caption", px: 12 },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-small font-bold text-graphite">{title}</h3>
      {children}
    </section>
  );
}

function Sheet({ theme }: { theme: "light" | "dark" }) {
  const [scope, setScope] = useState<"one" | "all">("one");
  const [strict, setStrict] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"dialog" | "drawer" | null>(null);

  return (
    <div className={`${theme} bg-paper text-ink rounded-md border border-rule p-6 space-y-10`}>
      <h2 className="text-title font-bold">{theme === "dark" ? "Dark: the reading room" : "Light: paper and ink"}</h2>

      <Section title="Colour">
        <ul className="grid grid-cols-2 gap-2">
          {COLOURS.map((c) => (
            <li key={c.token} className="flex items-center gap-3 rounded-md border border-rule bg-sheet p-2">
              <span aria-hidden="true" className={`h-10 w-10 shrink-0 rounded-sm border border-rule ${c.swatch}`} />
              <span className="min-w-0">
                <span className="block text-small font-bold">{c.token}</span>
                <span className="block text-caption text-graphite tabular-nums">{theme === "dark" ? c.dark : c.light}</span>
                <span className="block text-caption text-graphite">{c.use}</span>
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Type: Wix Madefor, Source Serif 4 for quotes, Noto Sans Ethiopic">
        <div className="space-y-2">
          {SIZES.map((s) => (
            <p key={s.name} className={`${s.cls} ${s.px >= 20 ? "font-bold" : ""}`}>
              <span className="text-caption text-graphite font-normal mr-3 tabular-nums">{s.name} {s.px}</span>
              Total tax expenditure
            </p>
          ))}
        </div>
        <p className="text-body">
          Figures line up: <span className="tabular-nums">ETB 120.7 billion, 38.9, 18.8, 44.6, 18.4</span>. Characters that are easy to
          confuse stay apart: 0 O o, 1 l I.
        </p>
        <blockquote className="border-l-2 border-highlight-line pl-3 font-serif text-body">
          Overall tax expenditures were ETB 120.7 billion in FY 2020/21.
        </blockquote>
        <p className="text-body">የኢትዮጵያ ገቢዎች ሚኒስቴር · Amharic in the same stack</p>
      </Section>

      <Section title="The evidence mark and box">
        <p className="text-body max-w-prose">
          Total tax expenditure was ETB 120.7 billion
          <EvidenceMark n={1} state="checked" where="page 16" onOpen={() => setToast("Evidence 1 would open page 16 beside the chat")} />
          in FY 2020/21, about 2.8% of GDP
          <EvidenceMark n={2} state="checked" where="page 4" />. One figure the checker could not match
          <EvidenceMark n={3} state="failed" where="page 9" />.
        </p>
        <div className="document-page bg-white rounded-sm border border-rule p-6 text-black">
          <p className="font-serif text-title font-bold mb-3">4.1 Overall tax expenditures</p>
          <p className="font-serif text-body">
            <span className="relative">
              Overall tax expenditures were ETB 120.7 billion in FY 2020/21.
              <EvidenceBox n={1} draw style={{ inset: "-3px -4px" }} label="The sentence that prints the figure" />
            </span>{" "}
            The estimate includes{" "}
            <span className="relative">
              ETB 38.9 billion
              <EvidenceBox tone="secondary" style={{ inset: "-3px -4px" }} label="Where a value was read but not found printed" />
            </span>{" "}
            in forgone customs duty.
          </p>
          <p className="text-caption text-graphite mt-4">
            Solid amber with its number: the cited sentence. Dashed grey: where a value was read but could not be found printed.
          </p>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap gap-2">
          <Button icon="upload_file">Upload a PDF</Button>
          <Button variant="secondary">Read the fields</Button>
          <Button variant="quiet">Cancel</Button>
          <Button variant="danger" icon="logout">Sign out</Button>
          <Button disabled>Answering…</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm">Small</Button>
          <Button size="sm" variant="secondary">
            Export CSV
          </Button>
          <ButtonLink href="/benchmarks" size="sm" variant="quiet" icon="monitoring">
            See the benchmarks
          </ButtonLink>
          <IconButton icon="attach_file" label="Upload a PDF" />
          <IconButton icon="content_copy" label="Copy the answer" variant="secondary" />
          <IconButton icon="close" label="Close" size="sm" />
        </div>
      </Section>

      <Section title="Choices">
        <SegmentedControl
          label="Search"
          value={scope}
          onChange={setScope}
          options={[
            { value: "one", label: "This report", icon: "description" },
            { value: "all", label: "All reports", icon: "travel_explore" },
          ]}
        />
        <Toggle
          label="Strict citations"
          description="Remove any sentence that does not cite its evidence."
          checked={strict}
          onChange={setStrict}
        />
      </Section>

      <Section title="Status">
        <div className="flex flex-wrap gap-2">
          <StatusTag icon="check_circle" tone="tick">
            Ready
          </StatusTag>
          <StatusTag icon="error" tone="query">
            Needs review
          </StatusTag>
          <StatusTag icon="progress_activity">Reading page 14 of 20</StatusTag>
          <StatusTag tone="evidence">Cell, page 16</StatusTag>
        </div>
      </Section>

      <Section title="Panel and table">
        <Panel title="How each page was read" actions={<Button size="sm" variant="secondary">Export CSV</Button>}>
          <Table caption="Pages and how they were read">
            <thead>
              <tr>
                <Th>Page</Th>
                <Th>Read by</Th>
                <Th numeric>Confidence</Th>
                <Th numeric>Time</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>4</Td>
                <Td>text layer</Td>
                <Td numeric>99%</Td>
                <Td numeric>0.2 s</Td>
              </tr>
              <tr>
                <Td>16</Td>
                <Td>layout model</Td>
                <Td numeric>94%</Td>
                <Td numeric>11.9 s</Td>
              </tr>
              <tr>
                <Td>17</Td>
                <Td>OCR</Td>
                <Td numeric>
                  <StatusTag tone="query">61%</StatusTag>
                </Td>
                <Td numeric>7.9 s</Td>
              </tr>
            </tbody>
          </Table>
        </Panel>
      </Section>

      <Section title="Empty and loading">
        <Panel>
          <EmptyState icon="fact_check" title="No fields read yet" action={<Button size="sm">Open a document</Button>}>
            Open a document and choose Read the fields; values that need a person show up here.
          </EmptyState>
        </Panel>
        <div className="space-y-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </Section>

      <Section title="Menus, dialogs and confirmations">
        <div className="flex flex-wrap items-center gap-2">
          <Menu
            label="Account"
            trigger={<span>A</span>}
            triggerClassName="w-9 h-9 rounded-full bg-action text-on-action font-bold text-small flex items-center justify-center"
            header={<p className="text-caption text-graphite">Signed in</p>}
            items={[
              { label: "Account info", icon: "info", onSelect: () => setToast("Account info") },
              { label: "Sign out", icon: "logout", tone: "query", onSelect: () => setToast("Signed out") },
            ]}
          />
          <Button variant="secondary" size="sm" onClick={() => setDialog("dialog")}>
            Open a dialog
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setDialog("drawer")}>
            Open a drawer
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setToast("Message sent")}>
            Show a confirmation
          </Button>
        </div>
      </Section>

      <Modal
        open={dialog !== null}
        onClose={() => setDialog(null)}
        title={dialog === "drawer" ? "Menu" : "Delete this document?"}
        variant={dialog === "drawer" ? "drawer" : "dialog"}
        className={dialog === "drawer" ? "p-4 space-y-3" : "max-w-md w-full p-6 space-y-4"}
      >
        <p className="text-body text-graphite">
          {dialog === "drawer" ? "The sidebar opens like this on a phone." : "Its pages, chats and fields are removed. This cannot be undone."}
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="quiet" onClick={() => setDialog(null)}>
            Keep it
          </Button>
          {dialog === "dialog" && (
            <Button variant="danger" onClick={() => setDialog(null)}>
              Delete the document
            </Button>
          )}
        </div>
      </Modal>
      <Toast message={toast} tone="tick" onDone={() => setToast(null)} />
    </div>
  );
}

export default function Specimen() {
  return (
    <main className="min-h-screen bg-paper text-ink px-4 sm:px-6 py-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="space-y-2 max-w-prose">
          <h1 className="text-heading font-bold">DocMind design system</h1>
          <p className="text-body text-graphite">
            Every token and shared component, in both themes. Blue for what comes in, gold for what comes out and what you press,
            green and red only for checks. This page exists in development only.
          </p>
          <p className="text-small text-graphite flex items-center gap-1">
            <Icon name="info" size={16} />
            Tokens live in <code className="font-mono">src/app/globals.css</code>; components in{" "}
            <code className="font-mono">src/components/ui</code>.
          </p>
        </header>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <Sheet theme="light" />
          <Sheet theme="dark" />
        </div>
      </div>
    </main>
  );
}
