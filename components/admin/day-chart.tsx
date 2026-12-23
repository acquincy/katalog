import { Empty } from "@/components/admin/parts";
import type { Bar } from "@/lib/metrics";

const DAY = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", timeZone: "UTC" });
const dayWords = (day: string) => DAY.format(new Date(`${day}T00:00:00Z`));
const barWords = ({ from, to }: Bar) => (from === to ? dayWords(from) : `${dayWords(from)} to ${dayWords(to)}`);

/**
 * One number over time. One series, so no legend; the tallest bar carries its number, the
 * rest show theirs on hover, and a table says the same in words.
 */
export function DayChart({ bars, caption }: { bars: Bar[]; caption: string }) {
  if (bars.every((b) => b.count === 0)) return <Empty>Nothing up to last night</Empty>;
  const max = Math.max(1, ...bars.map((b) => b.count));
  const tallest = bars.findLastIndex((b) => b.count === max);
  return (
    <figure className="relative">
      <div aria-hidden className="flex h-36 items-end gap-0.5 border-b border-ink/25 pt-6">
        {bars.map((bar, i) => (
          <div key={bar.from} className="group relative flex h-full flex-1 items-end justify-center">
            <div className="relative w-full max-w-6 rounded-t-[4px] bg-primary group-hover:bg-[#4526a6]" style={{ height: `${(bar.count / max) * 100}%` }}>
              {i === tallest && bar.count > 0 && (
                <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs font-semibold tabular-nums group-hover:opacity-0">{bar.count.toLocaleString("en-NG")}</span>
              )}
            </div>
            <span
              className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-md bg-ink px-2 py-1 text-xs font-semibold whitespace-nowrap text-white group-hover:block ${i < bars.length / 3 ? "left-0" : i > (bars.length * 2) / 3 ? "right-0" : ""}`}
            >
              {barWords(bar)}: {bar.count.toLocaleString("en-NG")}
            </span>
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-1.5 flex justify-between text-xs text-muted-foreground">
        <span>{dayWords(bars[0].from)}</span>
        <span>{dayWords(bars[bars.length - 1].to)}</span>
      </div>
      <div className="sr-only">
        <table>
          <caption>{caption}</caption>
          <tbody>
            {bars.map((bar) => (
              <tr key={bar.from}>
                <th scope="row">{barWords(bar)}</th>
                <td>{bar.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
