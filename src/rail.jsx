import React, { useEffect, useState } from 'react';
import { Part } from './part.jsx';
import DetentDial from './parts/detent-dial/detent-dial';
import { Readout } from './readout.jsx';
import { Clock } from './dwell.jsx';

function useMedia(query) {
  const [hit, setHit] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setHit(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return hit;
}

// The instrument rail beside the sheet: where the spacing comes from (distance, by dial or camera), what it is
// (type, gap, pitch, drawn as the angle your eye sees), and what this reading measured (pace, back moves, words).
export default function Rail({ start = 55, distance, estimate, changeDistance, result, pace, regressions, words, session, camera }) {
  const big = useMedia('(min-width: 1400px)');
  const small = useMedia('(max-width: 640px)');
  const size = small ? 190 : big ? 184 : 162;
  const camOn = estimate !== null;
  const floor = result.distance * Math.tan(0.58 * Math.PI / 180) / (2.54 / 96) < 16;
  const lineHeight = Math.max(result.rowPitch, result.fontSize * 1.35);
  const raised = lineHeight > result.rowPitch + 0.05;
  return <aside className="rail" aria-label="Spacing instruments">
    <section className="module module-distance" aria-labelledby="m-distance">
      <div className="module-head">
        <span className="label" id="m-distance">Viewing distance</span>
        <span className="chip" data-live={camOn || undefined}>{camOn ? 'Camera' : 'Set by hand'}</span>
      </div>
      <div className="dial-wrap">
        <Part id="detent-dial">
          <DetentDial label={camOn ? 'Camera' : 'Distance'} min={30} max={100} step={1} defaultValue={start} value={distance} onValueChange={changeDistance} formatValue={v => `${Math.round(v)}\u202Fcm`} size={size} readOnly={camOn} introFrom={30} />
        </Part>
        <div className="dial-side">
          <p>{camOn ? 'The camera is setting the distance. Keep this spacing to hand it back to the dial.' : `Turn the dial to the distance from your eyes to the screen. Arrow keys step 1 cm; double-click returns to ${start}.`}</p>
        </div>
      </div>
      {camera}
    </section>

    <section className="module module-spacing" aria-labelledby="m-spacing">
      <div className="module-head">
        <span className="label" id="m-spacing">Spacing at {distance} cm</span>
        <a className="chip" href="#method" title="How the spacing is set">Bouma’s law</a>
      </div>
      <Part id="mix3-motion-sliding-number" className="readouts">
        <Readout label="Type" value={result.fontSize} decimals={1} unit="px" sub={floor ? '16 px floor' : '0.58°'} spoken={`Type size ${result.fontSize.toFixed(1)} pixels`} />
        <Readout label="Letter gap" value={result.letterGap} decimals={1} unit="px" sub={`0.2°, ${result.letterArcMin}′`} spoken={`Letter gap ${result.letterGap.toFixed(1)} pixels`} />
        <Readout label="Line pitch" value={lineHeight} decimals={1} unit="px" sub={raised ? '1.35 × type' : `1°, ${result.rowArcMin}′`} spoken={`Line pitch ${lineHeight.toFixed(1)} pixels`} />
      </Part>
      <AngleDiagram distance={distance} pitch={result.rowPitch} />
    </section>

    <section className="module module-reading" aria-labelledby="m-reading">
      <div className="module-head">
        <span className="label" id="m-reading">This reading</span>
        <Clock start={session.start} />
      </div>
      <div className="readouts">
        <Readout label="Pace" value={pace ?? 0} idle={pace === null} unit="wpm" sub={pace === null ? 'starts at Next' : 'words a minute'} spoken={pace === null ? 'Pace is measured from your first move to the next line' : `Pace ${pace} words a minute`} />
        <Readout label="Back" value={regressions} unit="" sub="up a line" spoken={`${regressions} backward moves`} />
        <Readout label="Words" value={words} unit="" sub="since start" spoken={`${words} words advanced`} />
      </div>
      <p className="module-note">Saved readings and backups are in <a href="#sessions">Sessions</a>.</p>
    </section>
  </aside>;
}

// Eye, screen and the 1° line pitch between them. The angle never changes; the farther the screen, the more
// pixels it covers. The cone is drawn wider than 1° so it can be seen.
function AngleDiagram({ distance, pitch }) {
  const eyeX = 22, y = 38;
  const sx = 74 + ((distance - 30) / 70) * 214;
  const half = (sx - eyeX) * Math.tan(7 * Math.PI / 180);
  return <svg className="angle" viewBox="0 0 300 84" preserveAspectRatio="xMinYMid meet" role="img" aria-label={`At ${distance} centimetres, one degree covers ${pitch.toFixed(1)} pixels on the screen.`}>
    <polygon className="cone" points={`${eyeX},${y} ${sx},${y - half} ${sx},${y + half}`} />
    <line className="ray" x1={eyeX} y1={y} x2={sx} y2={y - half} />
    <line className="ray" x1={eyeX} y1={y} x2={sx} y2={y + half} />
    <ellipse className="eye" cx={eyeX - 6} cy={y} rx="11" ry="11" />
    <circle className="pupil" cx={eyeX} cy={y} r="3.6" />
    <line className="screen" x1={sx} y1="4" x2={sx} y2="66" />
    <line className="pitch" x1={sx} y1={y - half} x2={sx} y2={y + half} />
    <text x={Math.min(sx + 8, 252)} y={y + 4}>{pitch.toFixed(1)} px</text>
    <text x={eyeX + 16} y={y - 7}>1°</text>
    <line className="dim" x1={eyeX} y1="78" x2={sx} y2="78" />
    <line className="dim" x1={eyeX} y1="74" x2={eyeX} y2="82" />
    <line className="dim" x1={sx} y1="74" x2={sx} y2="82" />
    <text x={(eyeX + sx) / 2} y="73" textAnchor="middle">{distance} cm</text>
  </svg>;
}
