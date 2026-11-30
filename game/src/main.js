// EMBERVALE — bootstrap: find the canvas, build the game, and run the frame
// loop. The game object is exposed as window.__game so automated playtests
// can read the real state (health, day, phase) and drive real input.
import { createGame, frame } from './game.js';

const canvas = document.getElementById('game');
const game = createGame(canvas);

window.__game = game;
window.__shotReady = false;

// Any uncaught error is recorded where a playtest can see it.
window.addEventListener('error', (e) => {
  window.__error = String(e.message || e.error || 'unknown error');
});

function loop(ts) {
  frame(game, ts);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
