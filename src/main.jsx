import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { compute, phraseLines } from './engine.js';
import { Part } from './part.jsx';
import FaceControls from './face-controls.jsx';
import PdfImport from './pdf-import.jsx';
import ReadingLog from './reading-log.jsx';
import RecoveryCopy from './recovery-copy.jsx';
import GlassButton from './parts/glass-button/glass-button';
import SpeedDial from './parts/an3-speed-dial/animata/fabs/speed-dial';
import StatusButton from './parts/an3-status-button/animata/button/status-button';
import StorageStatus from './parts/an3-storage-status/animata/widget/storage-status';
import WaterTracker from './parts/an3-water-tracker/animata/widget/water-tracker';
import { GlareCard } from './parts/awm-ac-glare-card/components/ui/glare-card';
import MenuAnimation from './parts/an3-menu-animation/animata/list/menu-animation';
import { SlackRail } from './parts/awm-ns-tabs-slack-cable/registry/core/tabs-slack-cable/component';
import passage from './example.json';
import './reader.css';
import './position.css';

const fresh = (active = 0) => ({ active, start: null, elapsed: 0, from: active, furthest: active, regressions: 0 });
const escape = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function renderLogTabs({ items, value, onValueChange }) {
  return <Part id="awm-ns-tabs-slack-cable"><SlackRail className="log-rail" aria-label="Reading log tools" items={items} value={value} onValueChange={onValueChange} /></Part>;
}

function App() {
  const [text, setText] = useState(passage.text);
  const [session, setSession] = useState(() => fresh());
  const [manualDistance, setDistance] = useState(55);
  const [estimate, setEstimate] = useState(null);
  const [cameraKey, resetCamera] = useState(0);
  const [logDistance, setLogDistance] = useState(null);
  const distance = estimate ?? manualDistance;
  const lines = useMemo(() => phraseLines(text), [text]);
  const result = compute({ text, active: session.active, distance, lines });
  const move = direction => {
    const now = performance.now();
    if (session.start === null && direction > 0 && session.active < lines.length - 1) setLogDistance(Math.round(distance));
    setSession(s => {
      const active = Math.min(Math.max(0, lines.length - 1), Math.max(0, s.active + direction));
      if (active === s.active) return s;
      const regressions = s.regressions + Number(active < s.active);
      if (s.start === null) return direction > 0 ? { ...s, active, start: now, from: active, furthest: active, regressions } : { ...s, active, regressions };
      return { ...s, active, elapsed: now - s.start, furthest: Math.max(s.furthest, active), regressions };
    });
  };
  const changeText = value => { setText(value); setSession(fresh()); setLogDistance(null); };
  const changeDistance = value => { setDistance(Math.max(30, Math.min(100, Math.round(value)))); setSession(s => fresh(s.active)); setLogDistance(null); };
  const restoreDistance = value => { changeDistance(value); setEstimate(null); resetCamera(key => key + 1); };
  const wordsAdvanced = lines.slice(session.from, session.furthest).reduce((total, l) => total + l.words, 0);
  const pace = session.elapsed >= 1000 && wordsAdvanced ? Math.round(wordsAdvanced * 60000 / session.elapsed) : null;
  const firstLine = Math.max(0, Math.min(result.active - 2, lines.length - 5));
  const exportSheet = () => {
    const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>FoveaMask reading sheet</title><style>body{margin:2rem auto;padding:1rem;max-width:52rem;color:#192420;background:#faf8ef;font-family:Georgia,serif;font-size:${result.fontSize}px;letter-spacing:${result.letterGap}px;line-height:${Math.max(result.rowPitch, result.fontSize * 1.35)}px;overflow-wrap:anywhere}p{margin:.2em 0}</style><main><h1>Reading sheet</h1>${result.lines.map(l => `<p>${escape(l.text)}</p>`).join('')}</main></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'foveamask-reading-sheet.html';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const position = lines.length ? `Line ${result.active + 1} of ${lines.length}` : 'Enter a passage below to read.';
  return <>
    <Part id="glass-button" className="primary-action"><GlassButton id="next-line" type="button" onClick={() => move(1)} disabled={!lines.length || result.active >= lines.length - 1}>Next line <span aria-hidden="true">↓</span></GlassButton></Part>
    <Part id="awm-ac-glare-card"><GlareCard>
      <section data-result id="result" tabIndex={0} aria-label="Reading canvas; use the up and down arrow keys to move between lines" onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); move(event.key === 'ArrowDown' ? 1 : -1); }
      }}>
        <p className="line-position" aria-live="polite">{position}</p>
        <div className="reading-lines" style={{ fontSize: result.fontSize, letterSpacing: result.letterGap, lineHeight: `${Math.max(result.rowPitch, result.fontSize * 1.35)}px` }}>
          {lines.slice(firstLine, firstLine + 5).map((line, offset) => {
            const index = firstLine + offset;
            return <div key={index} className="reading-line" aria-current={index === result.active ? 'true' : undefined}>{line.text}</div>;
          })}
        </div>
      </section>
    </GlareCard></Part>
    {createPortal(<>
      <nav className="reader-nav" aria-label="Reading tools"><Part id="an3-menu-animation"><MenuAnimation menuItems={[
        { label: 'Edit passage', href: '#passage' },
        { label: 'Set viewing distance', href: '#distance' },
        { label: 'Compare reading sessions', href: '#log-title' },
        { label: lines.length ? `Back to line ${result.active + 1}` : 'Back to reading canvas', href: '#result' }
      ]} /></Part></nav>
      <div className="tool-grid">
        <section className="tool-panel" aria-labelledby="passage-title">
          <h2 id="passage-title">Your passage</h2>
          <label htmlFor="passage">Paste or edit text</label>
          <textarea id="passage" rows={7} value={text} onChange={event => changeText(event.target.value)} />
          <div className="tool-actions"><button type="button" onClick={() => changeText(passage.text)} disabled={text === passage.text}>Restore bundled passage</button><Part id="an3-status-button"><StatusButton key={`${result.lines.length}-${result.distance}`} onDownload={exportSheet} sheet={{ lines: result.lines.length, distance: result.distance }} disabled={!lines.length} /></Part></div>
          {text === passage.text && <p className="source"><a href={passage.source}>Visual crowding, Whitney and Levi</a>. We paraphrased the paper for this passage.</p>}
          <PdfImport onImport={changeText} />
        </section>
        <section className="tool-panel" aria-labelledby="spacing-title">
          <h2 id="spacing-title">Reading settings</h2>
          <div className="distance-control">
            <label htmlFor="distance">Manual viewing distance <output htmlFor="distance">{manualDistance} cm</output></label>
            <input id="distance" type="range" min="30" max="100" value={manualDistance} onChange={e => changeDistance(Number(e.target.value))} />
            <Part id="an3-speed-dial"><SpeedDial direction="left" triggerLabel="Viewing distance shortcuts" actionButtons={[
              { key: 'closer', icon: <Minus size={16} />, label: 'Decrease viewing distance by 5 cm', action: () => changeDistance(manualDistance - 5) },
              { key: 'baseline', icon: <RotateCcw size={16} />, label: 'Reset viewing distance to 55 cm', action: () => changeDistance(55) },
              { key: 'farther', icon: <Plus size={16} />, label: 'Increase viewing distance by 5 cm', action: () => changeDistance(manualDistance + 5) }
            ]} /></Part>
          </div>
          <p>Spacing targets: {result.letterArcMin}′ for letters and {result.rowArcMin}′ for lines. We assume the screen scale.</p>
          <h3>Reading at {distance} cm{estimate !== null ? ' (camera estimate)' : ''}</h3>
          {!!lines.length && <Part id="an3-storage-status"><StorageStatus current={result.active + 1} total={lines.length} /></Part>}
          <Part id="an3-water-tracker"><WaterTracker pace={pace} backward={session.regressions} words={wordsAdvanced} /></Part>
          <div className="tool-actions"><button type="button" onClick={() => move(-1)} disabled={result.active === 0}>Previous line</button><button type="button" onClick={() => { setSession(fresh()); setLogDistance(null); }} disabled={session.active === 0 && session.start === null}>Restart reading</button></div>
          <p className="source">Use the arrow keys when the reading canvas has focus. Changing the manual distance starts a new measurement.</p>
          <FaceControls key={cameraKey} distance={manualDistance} setEstimate={setEstimate} move={move} lockDistance={() => restoreDistance(distance)} />
        </section>
      </div>
      <ReadingLog distance={logDistance} pace={pace} backward={session.regressions} restoreDistance={restoreDistance} renderCopy={(code, fieldId) => <RecoveryCopy code={code} fieldId={fieldId} />} renderTabs={renderLogTabs} />
    </>, document.getElementById('reading-tools'))}
  </>;
}

createRoot(document.getElementById('app')).render(<App />);
