import React, { useRef, useState } from 'react';
import { Part } from './part.jsx';
import { extractPdf } from './pdf-text.js';
import { FileUpload } from './parts/awm-ac-file-upload/components/ui/file-upload';
import { TextRevealCard } from './parts/awm-ac-text-reveal-card/components/ui/text-reveal-card';
import './pdf-import.css';

export default function PdfImport({ onImport }) {
  const request = useRef(0);
  const [state, setState] = useState({ phase: 'idle' });
  async function open(files) {
    const id = ++request.current;
    if (files.length !== 1) { setState({ phase: 'error', message: 'Choose one PDF at a time.' }); return; }
    const file = files[0];
    setState({ phase: 'reading', name: file.name });
    try {
      const output = await extractPdf(file);
      if (id !== request.current) return;
      setState({ phase: 'ready', name: file.name, id, ...output });
    } catch (error) {
      if (id !== request.current) return;
      setState({ phase: 'error', message: /^(Choose|This PDF|We found|We could)/.test(error?.message) ? error.message : 'We couldn’t read this PDF. Try another file or paste its text.' });
    }
  }
  let status = '';
  if (state.phase === 'reading') status = `Reading ${state.name} on this device.`;
  if (state.phase === 'error') status = state.message;
  if (state.phase === 'applied') status = `Loaded ${state.name}. Reading starts at the first line.`;
  if (state.phase === 'ready') status = `Found text on ${state.pages} ${state.pages === 1 ? 'page' : 'pages'} in ${state.name}.` + (state.unreadable ? ` We couldn’t extract text from ${state.unreadable} ${state.unreadable === 1 ? 'page' : 'pages'}.` : '') + (state.hasUnmappedText ? ' Some characters could not be decoded.' : '');
  return <div className="pdf-import">
    <h3>Open a course PDF</h3>
    <p className="source">We extract selectable text on this device.</p>
    <Part id="awm-ac-file-upload"><FileUpload onChange={open} /></Part>
    <p className="source pdf-status" role="status">{status}</p>
    <Part id="awm-ac-text-reveal-card" key={state.id ?? 'help'}><TextRevealCard title={state.phase === 'ready' ? 'Preview extracted text' : 'Which PDFs can we read?'}>
      {state.phase === 'ready' ? <p>{state.text.slice(0, 650)}{state.text.length > 650 ? '…' : ''}</p> : <p>If you can select individual words in the original PDF, try opening it here. For scanned pages, paste text from an OCR copy. We don’t replace your passage until you choose to use the extracted text.</p>}
    </TextRevealCard></Part>
    {state.phase === 'ready' && <div className="tool-actions"><button type="button" onClick={() => { onImport(state.text); setState({ phase: 'applied', name: state.name }); document.getElementById('passage')?.focus(); }}>Use this text</button></div>}
  </div>;
}
