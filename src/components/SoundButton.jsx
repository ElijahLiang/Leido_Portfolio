// The sound button: in the homepage's bar, at the top of a work's sheet, in the /games header.
// What it shows comes from sfx.js's soundState(): 'locked' (sound has not started yet: dashed waves,
// a honey dot, and on the homepage's cover a paper tag), 'on', 'off' (muted) or 'none' (no Web
// Audio: no button at all).
import { useEffect, useState } from 'react';
import { Icon } from '../game/Art';
import { onSoundState, soundState, toggleSound } from '../game/sfx';
import { saveProgress } from '../progress.js';
import './sound-button.css';

// Sound on (the music box answers) or off (silent), kept for the next visit. The button and the M key
// both use it. Returns the new muted flag, or null when this browser has no Web Audio.
export function flipSound() {
  const muted = toggleSound();
  if (muted !== null) saveProgress({ muted });
  return muted;
}

export function useSoundState() {
  const [state, setState] = useState(soundState);
  useEffect(() => {
    setState(soundState());
    return onSoundState(setState);
  }, []);
  return state;
}

// `tag` adds the paper tag 点一下开声音 (the homepage's bar only; its CSS shows it on the cover).
export default function SoundButton({ className = '', tag = false }) {
  const state = useSoundState();
  if (state === 'none') return null;
  const on = state === 'on';
  return <button
    type="button"
    className={`sound-btn ${className}`.trim()}
    data-sound={state}
    onClick={flipSound}
    aria-label={on ? '关掉声音' : '打开声音'}
    aria-pressed={on}
    aria-keyshortcuts="M"
  >
    <Icon name={state === 'off' ? 'mute' : 'sound'} />
    {tag && <span className="sound-tag" aria-hidden="true">点一下开声音</span>}
  </button>;
}
