import React, { useState } from 'react';
import { Download } from 'lucide-react';

type Sheet = { lines: number; distance: number };
export default function StatusButton({ onDownload, sheet, disabled }: { onDownload: () => void; sheet: Sheet; disabled?: boolean }) {
  const [message, setMessage] = useState('');
  return <div>
    <button className="sheet-action" type="button" disabled={disabled} onClick={() => {
      try {
        onDownload();
        setMessage(`We prepared ${sheet.lines} ${sheet.lines === 1 ? 'line' : 'lines'} for reading at ${sheet.distance} cm. Check your browser’s downloads.`);
      } catch { setMessage('We couldn’t prepare the reading sheet. Try again.'); }
    }}><span><Download size={16} aria-hidden="true" /> Download {sheet?.lines ? `${sheet.lines} ${sheet.lines === 1 ? 'line' : 'lines'} as HTML` : 'spaced HTML sheet'}</span></button>
    <span className="source recovery-copy-status" role="status">{message}</span>
  </div>;
}
