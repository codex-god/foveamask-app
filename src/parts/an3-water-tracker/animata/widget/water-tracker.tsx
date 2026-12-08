import React from 'react';
import { BookOpen } from 'lucide-react';

export default function WaterTracker({ pace, backward, words }: { pace: number | null; backward: number; words: number }) {
  return <div className="session-tracker">
    <h3><BookOpen size={17} aria-hidden="true" /> Reading measurements</h3>
    <dl className="session-stats">
      <div><dt>Estimated pace</dt><dd>{pace === null ? 'Advance to measure' : `${pace} words/min`}</dd></div>
      <div><dt>Backward moves</dt><dd>{backward}</dd></div>
      <div><dt>Words advanced in this measurement</dt><dd>{words}</dd></div>
    </dl>
  </div>;
}
