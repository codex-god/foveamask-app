import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { compute, phraseLines } from './engine.js';
import { Part } from './part.jsx';
import ReadingSheet, { TYPEFACES } from './reader.jsx';
import Rail from './rail.jsx';
import FaceControls from './face-controls.jsx';
import Anatomy from './anatomy.jsx';
import Passage from './passage.jsx';
import ReadingLog from './reading-log.jsx';
import RecoveryCopy from './recovery-copy.jsx';
import { StatusIsland } from './parts/status-island/status-island';
import { SlackRail } from './parts/awm-ns-tabs-slack-cable/registry/core/tabs-slack-cable/component';
import passage from './example.json';
import './foveamask.css';

// One reading measurement. It starts at the first forward move; dwell is the time spent on each line, back the
// number of times the reader moved up from it.
const fresh = (active = 0, n = 0) => ({ active, start: null, elapsed: 0, from: active, furthest: active, regressions: 0, arrived: null, dwell: Array(n).fill(0), back: Array(n).fill(0) });
const escape = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const EXPORT_FONT = { sans: 'Verdana, Arial, sans-serif', serif: 'Georgia, serif', mono: '"Courier New", monospace' };
// Where the dial starts: a laptop or desktop screen at 55 cm, a phone held in the hand at 35 cm.
const START_CM = window.matchMedia('(max-width: 640px)').matches ? 35 : 55;

function renderLogTabs({ items, value, onValueChange }) {
  return <Part id="awm-ns-tabs-slack-cable"><SlackRail className="log-rail" aria-label="Reading log tools" items={items} value={value} onValueChange={onValueChange} /></Part>;
}

function App() {
  const [text, setText] = useState(passage.text);
  const [origin, setOrigin] = useState({ kind: 'bundled' });
  const [manualDistance, setDistance] = useState(START_CM);
  const [estimate, setEstimate] = useState(null);
  const [cameraKey, resetCamera] = useState(0);
  const [camera, setCamera] = useState({ phase: 'off', face: false, calibrated: false });
  const [logDistance, setLogDistance] = useState(null);
  const [typeface, setTypeface] = useState('sans');
  const [tasks, setTasks] = useState({});
  const distance = estimate ?? manualDistance;
  const lines = useMemo(() => phraseLines(text), [text]);
  const [session, setSession] = useState(() => fresh(0, phraseLines(passage.text).length));
  const result = compute({ text, active: session.active, distance, lines });

  const move = direction => {
    const now = performance.now();
    if (session.start === null && direction > 0 && session.active < lines.length - 1) setLogDistance(Math.round(distance));
    setSession(s => {
      const active = Math.min(Math.max(0, lines.length - 1), Math.max(0, s.active + direction));
      if (active === s.active) return s;
      const up = active < s.active;
      const regressions = s.regressions + Number(up);
      const back = s.back.slice();
      if (up) back[s.active] = (back[s.active] || 0) + 1;
      if (s.start === null) return direction > 0 ? { ...s, active, start: now, from: active, furthest: active, regressions, arrived: now, back } : { ...s, active, regressions, back };
      const dwell = s.dwell.slice();
      dwell[s.active] = (dwell[s.active] || 0) + (now - s.arrived);
      return { ...s, active, elapsed: now - s.start, furthest: Math.max(s.furthest, active), regressions, arrived: now, dwell, back };
    });
  };
  const changeText = (value, from = { kind: 'typed' }) => { setText(value); setOrigin(value === passage.text ? { kind: 'bundled' } : from); setSession(fresh(0, phraseLines(value).length)); setLogDistance(null); };
  const changeDistance = value => { setDistance(Math.max(30, Math.min(100, Math.round(value)))); setSession(s => fresh(s.active, lines.length)); setLogDistance(null); };
  const restoreDistance = value => { changeDistance(value); setEstimate(null); resetCamera(key => key + 1); };
  const restart = () => { setSession(fresh(0, lines.length)); setLogDistance(null); };
  const wordsAdvanced = lines.slice(session.from, session.furthest).reduce((total, l) => total + l.words, 0);
  const pace = session.elapsed >= 1000 && wordsAdvanced ? Math.round(wordsAdvanced * 60000 / session.elapsed) : null;
  const lineHeight = Math.max(result.rowPitch, result.fontSize * 1.35);
  const family = (TYPEFACES.find(t => t.value === typeface) || TYPEFACES[0]).family;

  const exportSheet = () => {
    const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>FoveaMask reading sheet</title><style>body{margin:2rem auto;padding:1rem;max-width:52rem;color:#1d1b17;background:#fbf8f2;font-family:${EXPORT_FONT[typeface]};font-size:${result.fontSize}px;letter-spacing:${result.letterGap}px;line-height:${lineHeight}px;overflow-wrap:anywhere}p{margin:.2em 0}h1{font-size:1rem;letter-spacing:0;color:#776f62;font-weight:400}</style><main><h1>Reading sheet, spaced for ${result.distance} cm</h1>${result.lines.map(l => `<p>${escape(l.text)}</p>`).join('')}</main></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'foveamask-reading-sheet.html';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const onTask = useCallback(task => setTasks(t => ({ ...t, [task.id]: { ...task, at: Date.now() } })), []);
  const dismiss = useCallback(id => { if (id === 'pdf' || id === 'backup') setTasks(t => { const n = { ...t }; delete n[id]; return n; }); }, []);
  const [cameraAt, setCameraAt] = useState(0);
  const onCamera = useCallback(status => { setCamera(status); setCameraAt(Date.now()); }, []);
  // A failed PDF read or backup stays in the island for eight seconds; the page itself keeps the full message.
  useEffect(() => {
    const timers = Object.values(tasks).filter(t => t.status === 'error').map(t => setTimeout(() => setTasks(s => {
      if (s[t.id]?.at !== t.at) return s;
      const n = { ...s };
      delete n[t.id];
      return n;
    }), 8000));
    return () => timers.forEach(clearTimeout);
  }, [tasks]);

  // The status island: what the spacing is following now, then any work in flight, newest last (the one it shows).
  const island = [{ id: 'spacing', status: 'done', label: `Spaced for ${distance} cm`, detail: estimate !== null ? 'by camera' : 'by dial', at: 0 }];
  const cam = camera.phase;
  if (cam === 'asking') island.push({ id: 'camera', status: 'running', label: 'Asking for the camera' });
  if (cam === 'loading') island.push({ id: 'camera', status: 'running', label: 'Loading face tracking' });
  if (cam === 'live') island.push(camera.calibrated
    ? { id: 'camera', status: camera.face ? 'done' : 'running', label: camera.face ? 'Camera tracking' : 'Face out of view', detail: `${distance} cm` }
    : { id: 'camera', status: camera.face ? 'done' : 'running', label: camera.face ? 'Face found' : 'Looking for your face', detail: camera.face ? 'calibrate next' : undefined });
  if (cam === 'denied' || cam === 'unavailable' || cam === 'failed' || cam === 'ended') island.push({ id: 'camera', status: 'error', label: cam === 'denied' ? 'Camera blocked' : cam === 'unavailable' ? 'No camera found' : cam === 'ended' ? 'Camera disconnected' : 'Camera did not start', detail: 'dial still works' });
  if (island.length > 1) island[1].at = cameraAt;
  if (tasks.pdf) island.push(tasks.pdf);
  if (tasks.backup) island.push(tasks.backup);
  island.sort((a, b) => a.at - b.at);

  const title = origin.kind === 'pdf' ? origin.name.replace(/\.pdf$/i, '') : origin.kind === 'typed' ? 'Your text' : 'Visual crowding';
  const source = origin.kind === 'bundled' ? <>after <a href={passage.source}>Whitney and Levi, 2011</a>, paraphrased</> : origin.kind === 'pdf' ? 'from your PDF, read on this device' : 'typed or pasted';

  const statusSlot = document.getElementById('status-slot');
  const anatomySlot = document.getElementById('anatomy');
  const toolsSlot = document.getElementById('reading-tools');

  return <>
    <section className="workbench" id="read" aria-label="Reader">
      <ReadingSheet lines={lines} result={result} typeface={typeface} setTypeface={setTypeface} title={title} source={source} move={move} restart={restart} canRestart={session.active !== 0 || session.start !== null} session={session} distance={distance} />
      <Rail start={START_CM} distance={distance} estimate={estimate} changeDistance={changeDistance} result={result} pace={pace} regressions={session.regressions} words={wordsAdvanced} session={session}
        camera={<FaceControls key={cameraKey} distance={manualDistance} setEstimate={setEstimate} move={move} lockDistance={() => restoreDistance(distance)} onStatus={onCamera} />} />
    </section>
    {statusSlot && createPortal(<Part id="status-island"><StatusIsland tasks={island} onDismiss={dismiss} /></Part>, statusSlot)}
    {anatomySlot && createPortal(<Anatomy lines={lines} result={result} typeface={typeface} distance={distance} />, anatomySlot)}
    {toolsSlot && createPortal(<>
      <Passage text={text} changeText={value => changeText(value)} restore={() => changeText(passage.text, { kind: 'bundled' })} isBundled={text === passage.text} bundledSource={passage.source}
        lines={lines} result={result} family={family} exportSheet={exportSheet} onTask={onTask}
        onImport={(value, name) => { changeText(value, { kind: 'pdf', name }); requestAnimationFrame(() => { document.getElementById('read')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); document.getElementById('result')?.focus({ preventScroll: true }); }); }} />
      <ReadingLog distance={logDistance} pace={pace} backward={session.regressions} restoreDistance={restoreDistance} renderCopy={(code, fieldId) => <RecoveryCopy code={code} fieldId={fieldId} />} renderTabs={renderLogTabs} onTask={onTask} />
    </>, toolsSlot)}
  </>;
}

createRoot(document.getElementById('app')).render(<App />);
