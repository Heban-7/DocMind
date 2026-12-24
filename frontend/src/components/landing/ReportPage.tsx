import { FOOTNOTE, PAGES, splitMarks, type Block } from "./sample-report";
import styles from "./Landing.module.css";

/** Something an answer can cite; `data-cell` is "page.row.year". */
function Cell({ id, children }: { id: string; children: React.ReactNode }) {
  return <span data-cell={id}>{children}</span>;
}

function Content({ block, page }: { block: Block; page: number }) {
  if (block.kind === "heading") return <h5>{block.text}</h5>;
  if (block.kind === "text") {
    return (
      <p>
        {splitMarks(block.text).map((part, i) =>
          part.id ? (
            <Cell key={i} id={`${page}.${part.id}.text`}>
              {part.words}
            </Cell>
          ) : (
            part.words
          ),
        )}
      </p>
    );
  }
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">{block.unit || <span className="sr-only">Item</span>}</th>
          <th scope="col">2025</th>
          <th scope="col">2024</th>
        </tr>
      </thead>
      <tbody>
        {block.rows.map((r) =>
          r.kind === "heading" ? (
            <tr key={r.label} className={styles.groupRow}>
              <td colSpan={3}>{r.label}</td>
            </tr>
          ) : (
            <tr key={r.id} className={r.kind === "total" ? styles.totalRow : undefined}>
              <td>
                <Cell id={`${page}.${r.id}.label`}>{r.label}</Cell>
              </td>
              <td>
                <Cell id={`${page}.${r.id}.25`}>{r.now}</Cell>
              </td>
              <td>
                <Cell id={`${page}.${r.id}.24`}>{r.before}</Cell>
              </td>
            </tr>
          ),
        )}
      </tbody>
    </table>
  );
}

/** Page n of the sample report, laid out like the PDF; its font size sets its scale. */
export default function ReportPage({ n }: { n: number }) {
  const page = PAGES[n - 1];
  return (
    <div className={styles.sheet}>
      {page.title && <h3>{page.title}</h3>}
      <h4 className={page.title ? undefined : styles.firstLine}>{page.subtitle}</h4>
      {page.blocks.map((b, i) => (
        <Content key={i} block={b} page={n} />
      ))}
      <div className={styles.foot}>
        <span>{FOOTNOTE}</span>
        <span>{n}</span>
      </div>
    </div>
  );
}
