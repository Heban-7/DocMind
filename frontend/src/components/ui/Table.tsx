import type { ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";

/** A data table: hairlines between rows, figures aligned (tabular numerals), scrolls sideways when narrow. */
export default function Table({ caption, children, className = "" }: { caption?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`overflow-x-auto ${className}`}>
      <table className="w-full text-left text-small border-collapse tabular-nums">
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </div>
  );
}

export function Th({ className = "", numeric, ...rest }: ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return (
    <th
      scope="col"
      className={`py-2 pr-3 text-caption font-bold text-graphite border-b border-line align-bottom ${numeric ? "text-right" : ""} ${className}`}
      {...rest}
    />
  );
}

export function Td({ className = "", numeric, ...rest }: TdHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return <td className={`py-2 pr-3 border-b border-rule align-top text-ink ${numeric ? "text-right" : ""} ${className}`} {...rest} />;
}
