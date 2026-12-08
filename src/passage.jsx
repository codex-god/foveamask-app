import React, { useLayoutEffect, useRef, useState } from 'react';
import { ChevronsLeftRight, RotateCcw } from 'lucide-react';
import { Part } from './part.jsx';
import PdfImport from './pdf-import.jsx';
import StatusButton from './parts/an3-status-button/animata/button/status-button';
import { ImageComparison, ImageComparisonPane, ImageComparisonSlider } from './parts/mix3-motion-image-comparison/components/core/image-comparison';

// The passage: type or paste it, open a course PDF, take it away as a spaced sheet, and compare the same lines at
// the browser's default setting and at the reader's spacing.
export default function Passage({ text, changeText, restore, isBundled, bundledSource, lines, result, family, exportSheet, onImport, onTask }) {
  const words = lines.reduce((a, l) => a + l.words, 0);
  return <section className="section" id="passage" aria-labelledby="passage-title">
    <div className="section-head">
      <div><p className="eyebrow">Passage</p><h2 id="passage-title">Bring your <em>own text</em></h2></div>
      <p className="section-lede">Paste a reading, or open the PDF your course gave you. FoveaMask breaks it into short phrase lines and sets them for your distance. You can take the spaced version with you as a web page.</p>
    </div>
    <div className="passage-grid">
      <div className="panel">
        <div className="panel-head">
          <h3 style={{ margin: 0 }}><label htmlFor="passage">Your passage</label></h3>
          <span className="label num">{words} words, {lines.length} lines</span>
        </div>
        <textarea id="passage" className="manuscript" rows={9} value={text} onChange={event => changeText(event.target.value)} spellCheck={false} />
        <div className="row">
          <button type="button" className="btn" onClick={restore} disabled={isBundled}><RotateCcw size={14} aria-hidden="true" /> Restore the sample passage</button>
          {isBundled && <span className="muted">Paraphrased from <a href={bundledSource}>Whitney and Levi (2011), Visual crowding</a>.</span>}
        </div>
      </div>
      <div className="stack">
        <div className="panel">
          <PdfImport onImport={onImport} onTask={onTask} />
        </div>
        <div className="panel">
          <div className="panel-head"><h3 style={{ margin: 0 }}>Take it with you</h3><span className="label">HTML sheet</span></div>
          <p className="muted" style={{ margin: '0 0 14px' }}>The passage with your letter gap, type size and line pitch, as a page that opens in any browser and prints.</p>
          <Part id="an3-status-button">
            <StatusButton
              key={`${result.lines.length}-${result.distance}`}
              onDownload={exportSheet}
              sheet={{ lines: result.lines.length, distance: result.distance }}
              disabled={!lines.length}
              idleLabel={`Download ${result.lines.length} ${result.lines.length === 1 ? 'line' : 'lines'} as HTML`}
              doneLabel="Sheet saved"
              doneMessage={sheet => `We prepared ${sheet.lines} ${sheet.lines === 1 ? 'line' : 'lines'} for reading at ${sheet.distance} cm. Check your browser’s downloads.`}
              failMessage="The sheet could not be prepared. Try again."
            />
          </Part>
        </div>
      </div>
    </div>
    <Compare lines={lines} result={result} family={family} />
  </section>;
}

// The mask, off and on: the same lines at the reader's spacing in both panes, so the divider cuts through the same
// words. Left of it every line is at full strength; right of it only the line in focus is, and the rest are dimmed.
function Compare({ lines, result, family }) {
  const ref = useRef(null);
  const [height, setHeight] = useState(260);
  const a = result.active;
  const from = Math.max(0, Math.min(a - 1, lines.length - 5));
  const rows = [0, 1, 2, 3, 4].map(k => from + k).filter(i => i >= 0 && i < lines.length);
  const lineHeight = Math.max(result.rowPitch, result.fontSize * 1.35);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) setHeight(Math.max(220, Math.min(560, el.scrollHeight + 82)));
  }, [lines, result.fontSize, result.letterGap, lineHeight, family, a]);
  if (!lines.length) return null;
  const style = { fontSize: result.fontSize, letterSpacing: result.letterGap, lineHeight: `${lineHeight}px`, fontFamily: family };
  const dim = i => Math.min(3, Math.abs(i - a));
  return <div className="compare">
    <div className="panel-head"><h3 style={{ margin: 0 }}>The mask, off and on</h3><span className="label">Drag, or use the arrow keys</span></div>
    <Part id="mix3-motion-image-comparison" className="compare-wrap">
      <div style={{ '--compare-h': `${height}px` }}>
      <ImageComparison className="compare-frame" initial={50} label="Compare the passage without and with the mask" springOptions={{ bounce: 0, duration: 0.25 }}>
        <ImageComparisonPane position="right" className="compare-pane off">
          {rows.map(i => <p key={i} style={style}>{lines[i].text}</p>)}
        </ImageComparisonPane>
        <ImageComparisonPane position="left" className="compare-pane on">
          <div ref={ref}>
            {rows.map(i => <p key={i} className={i === a ? 'focus' : undefined} data-d={dim(i)} style={style}>{lines[i].text}</p>)}
          </div>
        </ImageComparisonPane>
        <span className="compare-tag left">Mask off</span>
        <span className="compare-tag right">Mask on, line {a + 1}</span>
        <ImageComparisonSlider className="compare-handle"><span><ChevronsLeftRight size={16} aria-hidden="true" /></span></ImageComparisonSlider>
      </ImageComparison>
      </div>
    </Part>
    <div className="compare-cap"><span>Same lines, same spacing: {result.fontSize.toFixed(1)} px type, {result.letterGap.toFixed(1)} px gaps, {lineHeight.toFixed(1)} px pitch.</span><span>Left of the divider every line is at full strength. Right of it only the line you are on.</span></div>
  </div>;
}
