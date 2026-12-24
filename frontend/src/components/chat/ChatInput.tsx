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
  /** the first screen of a new chat: the box stands in the middle, without the note under it */
  opening?: boolean;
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
  opening = false,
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
    if (textareaRef.current) textareaRef.current.style.height = "52px";
  }, [text, isLoading, onSend, current]);

  return (
    // in the page's column (not floating over it), so it never covers the last answer
    <div className="z-30 mx-auto w-full max-w-reading shrink-0 px-4 pb-3 sm:px-6">
      <div className="relative rounded-xl bg-glass p-3 pt-2 shadow-lift ring-1 ring-line/60 backdrop-blur-lg focus-within:ring-2 focus-within:ring-action sm:p-4 sm:pt-3">
        <textarea
          ref={textareaRef}
          aria-label="Your question"
          className="block max-h-48 w-full resize-none border-none bg-transparent px-2 py-2.5 text-lead placeholder:text-graphite placeholder:opacity-100 focus:outline-none"
          placeholder={effectiveScope === "report" ? "Ask this report a question" : "Ask your reports a question"}
          rows={1}
          style={{ height: "52px", overflowY: "hidden" }}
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

        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-2 sm:gap-x-3">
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
          <IconButton icon="attach_file" label="Upload a PDF" className="-mr-1 text-graphite" onClick={() => fileInputRef.current?.click()} />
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

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <ModelPicker value={current} onChange={choose} />
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isLoading || !text.trim()}
              aria-label={isLoading ? "Answering" : "Send"}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-action text-on-action transition-transform hover:scale-107 hover:bg-action-strong disabled:scale-100 disabled:opacity-40"
            >
              <Icon name={isLoading ? "progress_activity" : "arrow_upward"} className={isLoading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>
      </div>
      {!opening && (
        <p className="mt-2 text-center text-caption text-graphite">
          Every number in an answer is checked against its evidence, but a page can be misread: open the citations to see the source.
        </p>
      )}
    </div>
  );
}
