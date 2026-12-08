import React, { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';

export default function RecoveryCopy({ code, fieldId = 'log-code' }) {
  const [status, setStatus] = useState('');
  useEffect(() => { setStatus(''); }, [code]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus('We copied the recovery code.');
    } catch {
      const field = document.getElementById(fieldId);
      field?.focus();
      field?.select();
      setStatus('We selected the code. Use your browser’s copy command.');
    }
  }
  return <><button type="button" className="recovery-copy" onClick={copy}><Copy size={16} aria-hidden="true" /> Copy recovery code</button><span className="source recovery-copy-status" role="status">{status}</span></>;
}
