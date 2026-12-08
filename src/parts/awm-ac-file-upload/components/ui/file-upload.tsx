"use client";
import React, { useRef, useState } from 'react';
import { Upload } from 'lucide-react';

export function FileUpload({ onChange }: { onChange: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  return <div className="pdf-drop" data-drag={drag} onDragOver={event => { if (Array.from(event.dataTransfer.types).includes('Files')) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; setDrag(true); } }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDrag(false); }} onDrop={event => {
    event.preventDefault();
    setDrag(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length) onChange(files);
  }}>
    <input ref={input} type="file" accept="application/pdf,.pdf" hidden aria-label="Course PDF" onChange={event => {
      const files = Array.from(event.currentTarget.files || []);
      event.currentTarget.value = '';
      if (files.length) onChange(files);
    }} />
    <button type="button" className="pdf-picker" onClick={() => input.current?.click()}><Upload size={16} aria-hidden="true" /> Choose a PDF</button>
    <span>or drop it here</span>
  </div>;
}
