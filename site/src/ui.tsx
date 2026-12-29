import { motion, useMotionValueEvent, useReducedMotion, useSpring, type HTMLMotionProps, type MotionValue } from "motion/react";
import { useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

export const SPRING = { type: "spring", stiffness: 380, damping: 28, mass: 0.8 } as const;

/** Content width in whole pixels, so charts can place marks with transforms instead of percentages. */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null), [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)));
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);
  return [ref, width] as const;
}

export function useMedia(query: string) {
  return useSyncExternalStore((changed) => { const list = matchMedia(query); list.addEventListener("change", changed); return () => list.removeEventListener("change", changed); }, () => matchMedia(query).matches);
}

/** One choice out of several. Radio inputs carry the keyboard behaviour; the pill only shows the result. */
export function Segmented<T extends string>({ label, options, value, onChange, pill, compact }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; pill?: string; compact?: boolean }) {
  const id = useId();
  return <fieldset className="min-w-0"><legend className="sr-only">{label}</legend>
    <div className="inline-flex max-w-full flex-wrap gap-0.5 rounded-[10px] border border-line bg-surface p-[3px]">
      {options.map(([key, name]) => <label key={key} className={`relative cursor-pointer rounded-[7px] text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-link ${compact ? "px-2.5 py-1" : "px-3 py-1.5"} ${key === value ? "text-ink" : "text-soft hover:text-ink"}`}>
        <input type="radio" name={id} checked={key === value} onChange={() => onChange(key)} className="sr-only" />
        {key === value && <motion.span layoutId={pill ?? id} transition={SPRING} style={{ borderRadius: 7 }} className="absolute inset-0 border border-white/10 bg-white/10" />}
        <span className="relative">{name}</span>
      </label>)}
    </div>
  </fieldset>;
}

const rise = { hidden: { opacity: 0, y: 18 }, shown: { opacity: 1, y: 0, transition: SPRING } };
const still = { hidden: { opacity: 1, y: 0 }, shown: { opacity: 1, y: 0 } };
/** Reveals its `Item` children one after another, the first time it is scrolled into view. */
export const Reveal = ({ children, amount = 0.2, ...rest }: HTMLMotionProps<"div"> & { amount?: number }) =>
  <motion.div initial="hidden" whileInView="shown" viewport={{ once: true, amount }} variants={{ hidden: {}, shown: { transition: { staggerChildren: 0.06 } } }} {...rest}>{children}</motion.div>;
export const Item = (props: HTMLMotionProps<"div">) => <motion.div variants={useReducedMotion() ? still : rise} {...props} />;

export function Section({ id, title, about, children }: { id: string; title: string; about: ReactNode; children: ReactNode }) {
  return <section id={id} className="pt-20 sm:pt-28">
    <Reveal amount={0.6}><Item><h2>{title}</h2></Item><Item><p className="mt-2 max-w-[68ch] text-soft">{about}</p></Item></Reveal>
    {children}
  </section>;
}
export const Panel = ({ className = "", ...rest }: React.ComponentProps<"div">) => <div className={`rounded-xl border border-line bg-surface ${className}`} {...rest} />;

/** A number that counts to its new value through the same spring as the marks around it. */
export function Num({ value, show }: { value: number; show: (v: number) => string }) {
  const still = useReducedMotion(), spring = useSpring(value, SPRING), ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { if (still) spring.jump(value); else spring.set(value); }, [value, still, spring]);
  useLayoutEffect(() => { ref.current!.textContent = show(spring.get()); }, [show, spring]);
  useMotionValueEvent(spring as MotionValue<number>, "change", (v) => { ref.current!.textContent = show(Math.max(0, v)); });
  return <span ref={ref} className="font-mono tabular-nums" />;
}
export const dot = (cli: boolean) => <i aria-hidden className={`mark inline-block size-2.5 shrink-0 ${cli ? "rounded-full bg-cli" : "rounded-[3px] bg-mcp"}`} />;
