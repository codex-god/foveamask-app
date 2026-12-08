import React, { useRef, useState } from 'react';
import { backUpRows, fetchRows } from './supabase-log.js';
import './reading-log.css';

const storeKey = 'foveamask-reading-log-v1';
const limit = 12;
const validDistance = cm => Number.isInteger(cm) && cm >= 30 && cm <= 100;
const valid = rows => Array.isArray(rows) && rows.length > 0 && rows.length <= limit && rows.every(row => row && validDistance(row.cm) && [row.pace, row.backward].every(n => Number.isInteger(n) && n >= 0 && n < 1000000));
const clean = rows => rows.map(({ cm, pace, backward }) => ({ cm, pace, backward }));
function load() {
  try { const rows = JSON.parse(localStorage.getItem(storeKey)); return valid(rows) ? clean(rows) : []; }
  catch { return []; }
}

export default function ReadingLog({ distance, pace, backward, restoreDistance, renderCopy, renderTabs }) {
  const [rows, setRows] = useState(load);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState('');
  const [tab, setTab] = useState('saved');
  const [backupCode, setBackupCode] = useState('');
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const log = useRef(null);
  const code = rows.length ? `FM1.${btoa(JSON.stringify(rows))}` : '';
  const current = { cm: distance, pace, backward };

  function save(next, message) {
    setRows(next);
    try {
      if (next.length) localStorage.setItem(storeKey, JSON.stringify(next));
      else localStorage.removeItem(storeKey);
      setStatus(message);
    } catch { setStatus(`${message} Browser storage is unavailable, so this change lasts only for this visit.`); }
  }

  async function cloud(message, perform) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setStatus(message);
    try { await perform(); }
    catch (error) { setStatus(error instanceof Error ? error.message : 'The Supabase request failed. Your browser’s log has not changed.'); }
    finally { busy.current = false; setPending(false); }
  }

  function createBackup() {
    if (!valid(rows)) return;
    void cloud('We’re saving an encrypted copy to Supabase.', async () => {
      const result = await backUpRows(clean(rows));
      setBackupCode(result);
      setStatus('Supabase confirmed the backup. Copy the encrypted recovery code to restore this copy on another device.');
    });
  }

  function applyRecovery(restored, source) {
    const focusWasInForm = log.current?.querySelector('form')?.contains(document.activeElement);
    save(clean(restored), `We restored ${restored.length} ${restored.length === 1 ? 'measurement' : 'measurements'} ${source} and set the manual viewing distance to ${restored[0].cm} cm.`);
    restoreDistance(restored[0].cm);
    setInput('');
    setTab('saved');
    if (focusWasInForm) requestAnimationFrame(() => log.current?.querySelector('[role="tab"][aria-selected="true"]')?.focus());
  }

  function recover(event) {
    event.preventDefault();
    if (busy.current) return;
    const value = input.trim();
    if (value.startsWith('FM2.')) {
      void cloud('We’re retrieving the encrypted copy from Supabase.', async () => {
        const restored = await fetchRows(value);
        if (!valid(restored)) throw new Error('The backup didn’t contain a readable log. Your browser’s log has not changed.');
        applyRecovery(restored, 'from Supabase');
      });
      return;
    }
    let restored;
    try {
      if (!value.startsWith('FM1.') || value.length > 2500) throw new Error();
      restored = JSON.parse(atob(value.slice(4)));
      if (!valid(restored)) throw new Error();
    } catch {
      setStatus('We couldn’t read that recovery code. Check that you copied the whole code.');
      return;
    }
    applyRecovery(restored, 'from your offline code');
  }

  const items = [
    { value: 'saved', label: 'Saved measurements', content: <>
      <div className="tool-actions"><button type="button" onClick={() => { if (!busy.current) save([current, ...rows].slice(0, limit), 'We saved this measurement.'); }} disabled={pending || !valid([current])}>Save this measurement</button></div>
      {pace === null && <p className="source">Advance through the passage until you have a pace estimate to save.</p>}
      {pace !== null && !validDistance(distance) && <p className="source">To save a measurement, start reading at a distance within the manual slider’s range.</p>}
      {!!rows.length && <>
        <table><caption>Saved measurements, newest first</caption><thead><tr><th scope="col">Starting distance</th><th scope="col">Words/min</th><th scope="col">Backward moves</th></tr></thead><tbody>{rows.map((row, index) => <tr key={index}><td>{row.cm} cm</td><td>{row.pace}</td><td>{row.backward}</td></tr>)}</tbody></table>
        <div className="tool-actions"><button type="button" disabled={pending} onClick={() => { if (!busy.current) save([], 'We cleared the saved log from this browser. Any backup copies are unchanged.'); }}>Clear this browser’s log</button></div>
      </>}
    </> },
    { value: 'recovery', label: 'Backup and restore', content: <>
      {rows.length ? <div className="log-backup">
        <h3>Back up the saved log</h3>
        <label htmlFor="log-code">Offline recovery code</label>
        <p className="source" id="log-code-help">Copy this code to restore your measurements without a connection. It is not encrypted.</p>
        <textarea id="log-code" aria-describedby="log-code-help" rows={2} readOnly value={code} onFocus={event => event.currentTarget.select()} />
        <div className="tool-actions">{renderCopy(code, 'log-code')}</div>
      </div> : <p className="source">Save a measurement to make a backup, or restore a log from a code you already have.</p>}
      {(rows.length > 0 || backupCode) && <div className="log-backup">
        <h3>Encrypted backup with Supabase</h3>
        <p className="source" id="log-cloud-help">We encrypt a copy of your saved distances and reading measurements in this browser before sending it to Supabase. We don’t send your passage, camera data, or recovery code. Anyone with the code can restore that copy.</p>
        {rows.length > 0 && <div className="tool-actions"><button type="button" aria-describedby="log-cloud-help" disabled={pending} onClick={createBackup}>Back up to Supabase</button></div>}
        {backupCode && <>
          <label htmlFor="log-cloud-code">Recovery code for your last Supabase backup</label>
          <textarea id="log-cloud-code" rows={2} readOnly value={backupCode} onFocus={event => event.currentTarget.select()} />
          <div className="tool-actions">{renderCopy(backupCode, 'log-cloud-code')}</div>
        </>}
      </div>}
      <form onSubmit={recover}>
        <label htmlFor="log-restore">Paste a recovery code</label>
        <p className="source" id="log-restore-help">We can restore an offline code without connecting. An encrypted backup code retrieves the copy from Supabase. Either one replaces this browser’s log and sets the manual distance from the newest entry.</p>
        <textarea id="log-restore" aria-describedby="log-restore-help" rows={2} value={input} readOnly={pending} maxLength={2500} onChange={event => setInput(event.currentTarget.value)} />
        <div className="tool-actions"><button type="submit" disabled={pending || !input.trim()}>Restore log</button></div>
      </form>
    </> }
  ];

  return <section ref={log} className="tool-panel reading-log" aria-labelledby="log-title">
    <h2 id="log-title">Compare reading sessions</h2>
    <p>We record the viewing distance at the first forward move. The pace estimate counts words advanced after that move. We save measurements in this browser only when you choose to save them.</p>
    {renderTabs({ items, value: tab, onValueChange: setTab })}
    <p className="source log-status" role="status">{status}</p>
  </section>;
}
