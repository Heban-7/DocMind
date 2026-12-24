import Link from "next/link";

import Icon from "@/components/ui/Icon";
import StatusTag from "@/components/ui/StatusTag";
import { displayFileName } from "@/lib/boxes";
import { fieldsPath } from "@/lib/paths";

/** The report a chat is about, once it is ready: one line instead of the finished upload card. */
export default function DocumentChip({ docId, fileName, pages, chat }: { docId: string; fileName: string; pages?: number; chat?: string }) {
  return (
    <div className="panel mb-10 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl px-5 py-3.5">
      <Icon name="description" size={18} className="hidden text-brand sm:block" />
      <span className="min-w-0 basis-full truncate text-small font-bold text-ink sm:flex-1 sm:basis-auto" title={displayFileName(fileName)}>
        {displayFileName(fileName)}
      </span>
      {pages ? <span className="text-caption text-graphite tabular-nums">{pages} pages</span> : null}
      <StatusTag tone="tick" icon="check_circle">
        Ready
      </StatusTag>
      <Link href={fieldsPath(docId, { chat })} className="text-small font-bold text-brand underline underline-offset-2 hover:no-underline">
        Fields and pages
      </Link>
    </div>
  );
}
