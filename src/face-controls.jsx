import React, { useEffect, useRef, useState } from 'react';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function geometry(points, video) {
  const aspect = video.videoWidth / video.videoHeight;
  const a = points[468], b = points[473], nose = points[1];
  if (!a || !b || !nose || !Number.isFinite(aspect)) return null;
  const dx = (b.x - a.x) * aspect, dy = b.y - a.y;
  const width = Math.hypot(dx, dy);
  if (width < 0.025 || width > 0.65) return null;
  const nx = (nose.x - (a.x + b.x) / 2) * aspect;
  const ny = nose.y - (a.y + b.y) / 2;
  return { width, pitch: Math.sign(dx) * (dx * ny - dy * nx) / (width * width) };
}

export default function FaceControls({ distance, setEstimate, move, lockDistance }) {
  const video = useRef(null), session = useRef(null), callbacks = useRef(null);
  const [phase, setPhase] = useState('off');
  const [face, setFace] = useState(false);
  const [calibrated, setCalibrated] = useState(false);
  const [tilt, setTilt] = useState(false);
  callbacks.current = { setEstimate, move, tilt };

  function release(s) {
    if (!s) return;
    clearTimeout(s.timer);
    s.stream?.getTracks().forEach(track => track.stop());
    s.model?.close();
    if (video.current?.srcObject === s.stream) video.current.srcObject = null;
  }

  function stop() {
    const s = session.current;
    session.current = null;
    release(s);
    setPhase('off');
    setFace(false);
    setCalibrated(false);
    setTilt(false);
    setEstimate(null);
  }

  useEffect(() => {
    const exit = () => { release(session.current); session.current = null; };
    window.addEventListener('pagehide', exit);
    return () => { window.removeEventListener('pagehide', exit); exit(); };
  }, []);

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) { setPhase('unavailable'); return; }
    const s = { reading: null, baseline: null, smoothed: null, armed: false, held: null, lastFrame: -1 };
    session.current = s;
    setPhase('asking');
    try {
      s.stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
      if (session.current !== s) { release(s); return; }
      setPhase('loading');
      const element = video.current;
      element.srcObject = s.stream;
      await element.play();
      if (session.current !== s) { release(s); return; }
      const entry = new URL('camkit-landmarks.mjs', document.baseURI).href;
      const { loadLandmarks } = await import(entry);
      if (session.current !== s) { release(s); return; }
      s.model = await loadLandmarks('face');
      if (session.current !== s) { release(s); return; }
      for (const track of s.stream.getVideoTracks()) track.addEventListener('ended', () => {
        if (session.current === s) { stop(); setPhase('ended'); }
      });
      setPhase('live');
      function detect() {
        if (session.current !== s) return;
        if (!document.hidden && element.readyState >= 2 && element.currentTime !== s.lastFrame) {
          s.lastFrame = element.currentTime;
          const result = s.model.detect(element);
          const reading = result.found ? geometry(result.points[0], element) : null;
          s.reading = reading;
          setFace(Boolean(reading));
          const controls = callbacks.current;
          if (reading && s.baseline) {
            const estimate = clamp(s.baseline.distance * s.baseline.width / reading.width, 30, 100);
            s.smoothed += (estimate - s.smoothed) * 0.25;
            controls.setEstimate(Math.round(s.smoothed));
            const delta = reading.pitch - s.baseline.pitch;
            if (Math.abs(delta) < 0.045) { s.armed = true; s.held = null; }
            else if (controls.tilt && s.armed && Math.abs(delta) > 0.12) {
              const now = performance.now(), direction = Math.sign(delta);
              if (!s.held || s.held.direction !== direction) s.held = { now, direction };
              else if (now - s.held.now >= 260) { controls.move(direction); s.armed = false; s.held = null; }
            } else s.held = null;
          } else { s.held = null; s.armed = false; }
        }
        s.timer = setTimeout(detect, document.hidden ? 500 : 125);
      }
      detect();
    } catch (error) {
      if (session.current !== s) { release(s); return; }
      stop();
      setPhase(error.name === 'NotAllowedError' ? 'denied' : error.name === 'NotFoundError' ? 'unavailable' : 'failed');
    }
  }

  function calibrate() {
    const s = session.current;
    if (!s?.reading) return;
    s.baseline = { ...s.reading, distance };
    s.smoothed = distance;
    s.held = null;
    s.armed = true;
    setEstimate(distance);
    setCalibrated(true);
  }

  const busy = phase === 'asking' || phase === 'loading';
  const live = phase === 'live';
  const messages = {
    off: 'Camera off. We use your manual distance.', asking: 'Allow camera access in your browser to continue.', loading: 'We’re loading face tracking on this device.',
    denied: 'Camera access was blocked. You can still read with the arrow keys.', unavailable: 'We couldn’t find an available camera. You can still set the distance manually.',
    failed: 'We couldn’t start face tracking. Try again or keep reading manually.', ended: 'The camera disconnected. You can restart it or read manually.'
  };
  const status = live ? (!face ? (calibrated ? 'Face out of view. We’re holding the last spacing.' : 'Face the camera so we can calibrate.') : calibrated ? 'MediaPipe Face Landmarker is estimating your viewing distance on this device.' : 'Face found. Set your measured distance above, then calibrate.') : messages[phase];

  return <div className="face-controls">
    <h3>Camera reading</h3>
    <p className="source">Measure from your eyes to the screen, set that distance above, and look straight ahead to calibrate. We use the change in apparent iris separation to estimate distance. Turning your head can shift the estimate. We don’t send or store video.</p>
    <video ref={video} muted playsInline hidden aria-hidden="true" />
    <p role="status" className="source">{status}</p>
    <div className="tool-actions">
      <button id="camera-toggle" type="button" onClick={busy || live ? stop : start}>{busy ? 'Cancel camera' : live ? 'Turn camera off' : 'Turn camera on'}</button>
      {live && <button type="button" disabled={!face} onClick={calibrate}>{calibrated ? 'Recalibrate' : 'Calibrate distance'}</button>}
      {live && calibrated && <button type="button" onClick={lockDistance}>Keep current spacing</button>}
    </div>
    {calibrated && <><label className="camera-option"><input type="checkbox" checked={tilt} onChange={event => { setTilt(event.target.checked); if (session.current) { session.current.held = null; session.current.armed = false; } }} /> Move between lines with head tilt</label><p className="source">Tilt gently up or down, then return to center before the next move.</p></>}
  </div>;
}
