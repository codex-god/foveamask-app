import React from 'react';
import { SlidingNumber } from './parts/mix3-motion-sliding-number/components/core/sliding-number';

// Rolling digits for a number the page computed. Screen readers get the plain value from the caller's label.
export function Digits({ value, decimals, pad }) {
  return <span className="digits" aria-hidden="true"><SlidingNumber value={value} decimals={decimals} padStart={pad} /></span>;
}

// The digits start at zero and roll up to the computed value once the page has painted.
function useArrived(value) {
  const [ready, setReady] = React.useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  React.useEffect(() => { const id = setTimeout(() => setReady(true), 260); return () => clearTimeout(id); }, []);
  return ready ? value : 0;
}

// One instrument readout: a tracked label, the rolling value, its unit and a line of context under it.
export function Readout({ label, value, decimals, unit, sub, idle, spoken }) {
  const shown = useArrived(value);
  return <div className="readout" data-idle={idle || undefined}>
    <span className="label">{label}</span>
    <span className="val">
      {idle ? <span className="digits idle" aria-hidden="true"><i /><i /><i /></span> : <Digits value={shown} decimals={decimals} />}
      {unit && <span className="unit" aria-hidden="true">{unit}</span>}
      <span className="sr-only">{spoken}</span>
    </span>
    {sub && <span className="sub">{sub}</span>}
  </div>;
}

// A segmented control with a sliding thumb (used for the reading typeface).
export function Segmented({ label, value, options, onChange }) {
  const refs = React.useRef([]);
  const [thumb, setThumb] = React.useState(null);
  const index = Math.max(0, options.findIndex(o => o.value === value));
  React.useLayoutEffect(() => {
    const measure = () => {
      const el = refs.current[index];
      if (el) setThumb({ left: el.offsetLeft, width: el.offsetWidth });
    };
    measure();
    document.fonts?.ready.then(measure);
  }, [index, options.length]);
  const onKey = event => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    const next = (index + step + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };
  return <div className="seg" role="radiogroup" aria-label={label} onKeyDown={onKey}>
    {thumb && <span className="seg-thumb" style={{ left: thumb.left, width: thumb.width }} aria-hidden="true" />}
    {options.map((o, i) => <button key={o.value} ref={el => { refs.current[i] = el; }} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} className={o.className} onClick={() => onChange(o.value)} title={o.title}>{o.label}</button>)}
  </div>;
}
