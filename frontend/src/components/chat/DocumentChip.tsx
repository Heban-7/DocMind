import Link from "next/link";

import Icon from "@/components/ui/Icon";
import StatusTag from "@/components/ui/StatusTag";
import { displayFileName } from "@/lib/boxes";

/** The report a chat is about, once it is ready: one line instead of the finished upload card. */
export default function DocumentChip({ docId, fileName, pages }: { docId: string; fileName: string; pages?: number }) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-rule bg-sheet px-3 py-2">
      <Icon name="description" size={18} className="hidden text-graphite sm:block" />
      <span className="min-w-0 basis-full truncate text-small font-bold text-ink sm:flex-1 sm:basis-auto" title={displayFileName(fileName)}>
        {displayFileName(fileName)}
      </span>
      {pages ? <span className="text-caption text-graphite tabular-nums">{pages} pages</span> : null}
      <StatusTag tone="tick" icon="check_circle">
        Ready
      </StatusTag>
      <Link href={`/documents/${docId}`} className="text-small font-bold text-ink underline underline-offset-2 hover:no-underline">
        Fields and pages
      </Link>
    </div>
  );
}
