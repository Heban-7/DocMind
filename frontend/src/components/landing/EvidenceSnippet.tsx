import Image from "next/image";

import figure from "@/app/landing-figure.json";
import { EvidenceBox } from "@/components/ui/Evidence";
import Icon from "@/components/ui/Icon";

/**
 * One piece of evidence from the demo's first answer, as the evidence pane
 * shows it: the page with the cell boxed, and the line saying it matched.
 * For the sign-in page and the other places that need a small proof.
 */
export default function EvidenceSnippet({ n = 2 }: { n?: number }) {
  const mark = figure.marks.find((m) => m.n === n) ?? figure.marks[0];
  const page = figure.pages[String(mark.page) as keyof typeof figure.pages];
  return (
    <figure className="overflow-hidden rounded-lg bg-sheet text-ink shadow-window">
      <div className="document-page relative bg-white">
        <Image
          src={page.src}
          width={page.width}
          height={page.height}
          sizes="32rem"
          alt={`Page ${mark.page} of the sample report, with evidence ${mark.n} boxed`}
          className="block h-auto w-full"
        />
        {mark.boxes.map((b, i) => (
          <EvidenceBox
            key={i}
            n={i === 0 ? mark.n : undefined}
            style={{ left: `${b.left}%`, top: `${b.top}%`, width: `${b.width}%`, height: `${b.height}%` }}
          />
        ))}
      </div>
      {mark.checked.length > 0 && (
        <figcaption className="flex items-center gap-1.5 border-t border-rule px-4 py-3 text-small font-bold text-tick">
          <Icon name="check_circle" size={16} />
          {mark.checked.join(", ")} matched on page {mark.page}
        </figcaption>
      )}
    </figure>
  );
}
