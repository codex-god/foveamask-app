import React from 'react';

export default function StorageStatus({ current, total }: { current: number; total: number }) {
  const before = (current - 1) / total * 100;
  const here = 100 / total;
  const remaining = total - current;
  return <div>
    <div className="position-track" role="progressbar" aria-label="Passage position" aria-valuemin={0} aria-valuemax={total} aria-valuenow={current} aria-valuetext={`Line ${current} of ${total}`}>
      <span className="position-segment before" style={{ width: `${before}%` }} />
      <span className="position-segment here" style={{ width: `${here}%` }} />
    </div>
    <p className="position-caption source"><span>Focused line {current}</span><span>{remaining ? `${remaining} ${remaining === 1 ? 'line' : 'lines'} ahead` : 'End of passage'}</span></p>
  </div>;
}
