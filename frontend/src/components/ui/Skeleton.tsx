/** A placeholder line or block while content loads (hidden from screen readers). */
export default function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  return <div aria-hidden="true" className={`rounded-sm bg-well animate-pulse ${className}`} />;
}
