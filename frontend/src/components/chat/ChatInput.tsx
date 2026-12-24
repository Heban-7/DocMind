"use client";

import { useCallback, useRef, useState } from "react";

import ModelPicker from "./ModelPicker";
import Icon from "@/components/ui/Icon";
import IconButton from "@/components/ui/IconButton";
import SegmentedControl from "@/components/ui/SegmentedControl";
import Toggle from "@/components/ui/Toggle";

export type SearchScope = "report" | "all";

interface ChatInputProps {
  onSend: (text: string, model: string) => void;
  isLoading: boolean;
  onAttachFile?: (file: File) => void;
  selectedModel?: string;
  onSelectModel?: (modelId: string) => void;
  /** where the question is searched: the chat's report, or every report */
  scope: SearchScope;
  onScope: (scope: SearchScope) => void;
  /** a report is attached to this chat, so "This report" can be chosen */
  hasReport: boolean;
  /** strict citations: every sentence must cite the page (one report at a time) */
  strict: boolean;
  onStrict: (on: boolean) => void;
}

export default function ChatInput({
  onSend,
  isLoading,
  onAttachFile,
  selectedModel = "",
  onSelectModel,
  scope,
  onScope,
  hasReport,
  strict,
  onStrict,
}: ChatInputProps) {
  const [text, setText] = useState("");
  const [model, setModel] = useState(selectedModel);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const current = selectedModel || model;
  const effectiveScope: SearchScope = hasReport ? scope : "all";

  const choose = (id: string) => {
    setModel(id);
    onSelectModel?.(id);
  };

  const handleSubmit = useCallback(() => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;
    onSend(trimmed, current);
    setText("");
    if (textareaRef.current) textareaRef.current.style.height = "48px";
  }, [text, isLoading, onSend, current]);

  return (
    // in the page's column (not floating over it), so it never covers the last answer
    <footer className="z-30 flex w-full shrink-0 justify-center px-4 pb-2 pt-1 sm:px-6 sm:pb-4">
      <div className="relative w-full max-w-reading space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <SegmentedControl<SearchScope>
            label="Search"
            size="sm"
            value={effectiveScope}
            onChange={(v) => (v === "report" && !hasReport ? undefined : onScope(v))}
            options={
              hasReport
                ? [
                    { value: "report", label: "This report", icon: "description" },
                    { value: "all", label: "All reports", icon: "travel_explore" },
                  ]
                : [{ value: "all", label: "All reports", icon: "travel_explore" }]
            }
          />
          <Toggle
            compact
            label="Strict citations"
            description={
              effectiveScope === "all"
                ? "Works on one report at a time: choose This report."
                : "Every sentence must cite its page; uncited ones are removed."
            }
            checked={strict && effectiveScope === "report"}
            disabled={effectiveScope === "all"}
            onChange={onStrict}
          />
        </div>

        <div className="relative flex flex-wrap items-end gap-x-2 gap-y-1 rounded-md border border-line bg-sheet p-2 focus-within:ring-2 focus-within:ring-ink sm:flex-nowrap">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file && onAttachFile) onAttachFile(file);
              e.target.value = "";
            }}
          />
          <IconButton icon="attach_file" label="Upload a PDF" className="text-graphite" onClick={() => fileInputRef.current?.click()} />

          <ModelPicker value={current} onChange={choose} />

          <textarea
            ref={textareaRef}
            aria-label="Your question"
            className="order-first w-full min-w-0 resize-none border-none bg-transparent px-2 py-3 text-ink placeholder:text-graphite focus:outline-none focus:ring-0 sm:order-none sm:w-auto sm:flex-1 max-h-48"
            placeholder={effectiveScope === "report" ? "Ask this report a question, or check a figure…" : "Ask your reports a question…"}
            rows={1}
            style={{ height: "48px", overflowY: "hidden" }}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onInput={() => {
              const el = textareaRef.current;
              if (el) {
                el.style.height = "";
                el.style.height = el.scrollHeight + "px";
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
          />

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isLoading || !text.trim()}
            aria-label={isLoading ? "Answering" : "Send"}
            className="ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand hover:bg-brand-strong disabled:opacity-40 sm:ml-0"
          >
            <Icon name={isLoading ? "progress_activity" : "arrow_upward"} className={isLoading ? "animate-spin" : ""} />
          </button>
        </div>
        <p className="text-center text-caption text-graphite">
          Every number in an answer is checked against its evidence, but a page can be misread: open the citations to see the source.
        </p>
      </div>
    </footer>
  );
}
