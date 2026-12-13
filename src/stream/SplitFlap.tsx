import { useEffect, useMemo, useState } from "react";

/** One split-flap tile: top half flips down on the centre axis, bottom half follows. */
function FlapCell({ seq, delay, flipMs, w, h, fz }: { seq: string[]; delay: number; flipMs: number; w: number; h: number; fz: number }) {
  const [i, setI] = useState(0);
  const [done, setDone] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    let k = 0;
    const tick = () => {
      k += 1;
      setI(k);
      if (k < seq.length - 1) t = setTimeout(tick, flipMs);
      else t = setTimeout(() => setDone(true), flipMs);
    };
    t = setTimeout(tick, delay);
    return () => clearTimeout(t);
  }, [seq, delay, flipMs]);
  const cur = seq[i];
  const prev = i > 0 ? seq[i - 1] : cur;
  const d = { animationDuration: `${flipMs}ms` };
  return (
    <span className={`sf-cell${done ? " sf-done" : ""}`} style={{ width: w, height: h, fontSize: fz }}>
      <span className="sf-half sf-top"><span className="sf-ch">{cur}</span></span>
      <span className="sf-half sf-bot"><span className="sf-ch">{prev}</span></span>
      {i > 0 && (
        <span key={`t${i}`} className="sf-flap sf-ftop" style={d}><span className="sf-ch">{prev}</span></span>
      )}
      {i > 0 && (
        <span key={`b${i}`} className="sf-flap sf-fbot" style={d}><span className="sf-ch">{cur}</span></span>
      )}
    </span>
  );
}

type Props = {
  text: string;
  pool: string;
  start: number;
  cellDelay: number;
  flipMs: number;
  steps: [number, number];
  w: number;
  h: number;
  fz: number;
  className?: string;
};

/** A row of split-flap tiles that shuffle and settle left to right. Commas and spaces stay still. */
export function SplitFlap({ text, pool, start, cellDelay, flipMs, steps, w, h, fz, className }: Props) {
  const chars = useMemo(() => Array.from(text), [text]);
  const seqs = useMemo(() => {
    const p = Array.from(pool);
    let n = 0;
    return chars.map((c) => {
      if (c === "," || c === " ") return null;
      const cnt = steps[0] + Math.floor(Math.random() * (steps[1] - steps[0] + 1)) + Math.min(2, Math.floor(n / 3));
      n += 1;
      const s = [" "];
      for (let j = 0; j < cnt; j++) {
        let r = p[Math.floor(Math.random() * p.length)];
        if (r === c || r === s[s.length - 1]) r = p[(p.indexOf(r) + 1) % p.length];
        s.push(r);
      }
      s.push(c);
      return s;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chars, pool, steps[0], steps[1]]);
  let cell = 0;
  return (
    <span className={`sf-row ${className ?? ""}`}>
      {chars.map((c, k) => {
        const s = seqs[k];
        if (!s) return <span key={k} className={c === "," ? "sf-comma" : "sf-gap"} style={{ fontSize: fz, height: h }}>{c === "," ? "," : ""}</span>;
        const at = start + cell * cellDelay;
        cell += 1;
        return <FlapCell key={`${text}-${k}`} seq={s} delay={at} flipMs={flipMs} w={w} h={h} fz={fz} />;
      })}
    </span>
  );
}
