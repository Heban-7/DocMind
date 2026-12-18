"use client";

import { useCallback, useRef, useState } from "react";

import ModelPicker from "./ModelPicker";
import Icon from "@/components/ui/Icon";

interface ChatInputProps {
  onSend: (text: string, model: string) => void;
  isLoading: boolean;
  onAttachFile?: (file: File) => void;
  selectedModel?: string;
  onSelectModel?: (modelId: string) => void;
}

export default function ChatInput({ onSend, isLoading, onAttachFile, selectedModel = "", onSelectModel }: ChatInputProps) {
  const [text, setText] = useState("");
  const [model, setModel] = useState(selectedModel);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const current = selectedModel || model;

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
    <footer className="shrink-0 w-full px-4 sm:px-6 pb-2 sm:pb-4 pt-1 flex justify-center z-30">
      <div className="w-full max-w-reading relative">
        <div className="relative bg-sheet border border-line rounded-md sm:rounded-md p-2 pr-2 flex flex-wrap sm:flex-nowrap items-end gap-x-2 gap-y-1 focus-within:ring-2 focus-within:ring-ink transition-all">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf"
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file && onAttachFile) onAttachFile(file);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-2 text-graphite hover:text-ink transition-colors rounded-full hover:bg-well"
            aria-label="Upload a PDF"
            title="Upload a PDF"
          >
            <Icon name="attach_file" />
          </button>

          <ModelPicker value={current} onChange={choose} />

          <textarea
            ref={textareaRef}
            aria-label="Your question"
            className="order-first w-full sm:order-none sm:w-auto sm:flex-1 min-w-0 bg-transparent border-none focus:ring-0 focus:outline-none py-3 px-2 text-ink placeholder:text-graphite resize-none max-h-48"
            placeholder="Ask a question or check a figure…"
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
            className="ml-auto sm:ml-0 bg-ink text-on-ink w-10 h-10 rounded-full flex items-center justify-center transition-all hover:opacity-90 disabled:opacity-40 shrink-0"
          >
            <Icon name={isLoading ? "progress_activity" : "arrow_upward"} className={`${isLoading ? "animate-spin" : "font-bold"}`} />
          </button>
        </div>
        <p className="text-center text-caption text-graphite mt-1">
          Every number in an answer is checked against its evidence, but a page can be misread: open the citations to see the source.
        </p>
      </div>
    </footer>
  );
}
