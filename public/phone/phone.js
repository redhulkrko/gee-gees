// ============================================================
// PHONE CONTROLLER
// Runs on each player's phone. It:
//   - joins a room with the code from the TV and a name
//   - lets the player pick auto or manual jumping
//   - sends BOOST and JUMP presses to the TV
//   - shows news from the TV (jumps, falls, finishing place)
// ============================================================

// The connection to the server
const socket = io();

// What this phone knows about itself
let isVip = false;            // the VIP starts each race
let jumpMode = 'auto';        // 'auto' or 'manual'
let resultText = '';          // how we did, shown at the end

// A quick way to grab something on the page by its id
const find = id => document.getElementById(id);

// Shows one screen and hides the rest.
//   name - 'join', 'lobby', 'race', 'results' or 'ended'
function showScreen(name) {
  for (const screen of document.querySelectorAll('section')) {
    screen.hidden = screen.id !== name + '-screen';
  }
}

// Sends a button press to the TV (through the server)
//   type  - 'jumpMode', 'start', 'boost', 'jump' or 'backToLobby'
//   value - extra info (only used for jumpMode)
function sendAction(type, value) {
  socket.emit('player:action', { type, value });
}

// Shows or hides the VIP-only buttons
function updateVipButtons() {
  find('start-button').hidden = !isVip;
  find('waiting-text').hidden = isVip;
  find('lobby-button').hidden = !isVip;
  find('results-waiting').hidden = isVip;
}

// =====================================================
// 1. JOINING
// =====================================================

// If the address has ?code=ABCD (from the QR code), fill it in
find('code-box').value = new URLSearchParams(location.search).get('code') || '';

// Remember the last name used on this phone
find('name-box').value = localStorage.getItem('geegees-name') || '';

find('join-button').onclick = () => {
  const code = find('code-box').value;
  const name = find('name-box').value;

  // Ask the server to let us in. It replies with { ok } or { error }
  socket.emit('player:join', { code, name }, reply => {
    if (reply.error) {
      find('join-error').textContent = reply.error;
      return;
    }

    localStorage.setItem('geegees-name', reply.name);
    isVip = reply.isVip;
    find('welcome').textContent = `You're in, ${reply.name}!`;
    updateVipButtons();
    showJumpMode();
    showScreen('lobby');
  });
};

// =====================================================
// 2. LOBBY
// =====================================================

// Highlights the chosen jump mode and explains it
function showJumpMode() {
  find('auto-button').classList.toggle('picked', jumpMode === 'auto');
  find('manual-button').classList.toggle('picked', jumpMode === 'manual');
  find('jump-explainer').textContent = jumpMode === 'auto'
    ? 'Your horse jumps by itself.'
    : 'You press JUMP when the fence comes. Time it right for a perfect jump. Miss it and you might fall!';
}

function pickJumpMode(mode) {
  jumpMode = mode;
  showJumpMode();
  sendAction('jumpMode', mode);
}

find('auto-button').onclick = () => pickJumpMode('auto');
find('manual-button').onclick = () => pickJumpMode('manual');
find('start-button').onclick = () => sendAction('start');

// =====================================================
// 3. RACE
// =====================================================

find('boost-button').onclick = () => sendAction('boost');

find('jump-button').onclick = () => {
  sendAction('jump');
  resetJumpButton();   // one press per fence
};

// Shows a message in big letters
function showNews(text) {
  find('news-text').textContent = text;
}

// =====================================================
// 4. RESULTS
// =====================================================

find('lobby-button').onclick = () => sendAction('backToLobby');

// =====================================================
// MESSAGES FROM THE TV
// =====================================================

// The race has moved on: 'lobby', 'trot', 'racing' or 'results'
socket.on('race:state', ({ state }) => {
  if (state === 'lobby') {
    showScreen('lobby');
  }

  if (state === 'trot') {
    showNews('Trotting to the start...');
    find('boost-button').disabled = true;
    find('jump-button').disabled = true;
    showScreen('race');
  }

  if (state === 'racing') {
    showNews("And they're off!");
    find('boost-button').disabled = false;
  }

  if (state === 'results') {
    find('result-text').textContent = resultText;
    showScreen('results');
  }
});

// Which horse is ours
socket.on('you:horse', ({ number, jumpMode: mode }) => {
  find('horse-text').textContent = `You're horse ${number}`;
  find('jump-button').hidden = mode !== 'manual';   // only manual jumpers get a JUMP button
  resultText = '';
});

// Manual jumpers: a fence is coming, get ready to press JUMP!
socket.on('you:fenceComing', () => {
  find('jump-button').disabled = false;
  find('jump-button').classList.add('ready');
  showNews('Fence coming... get ready!');
  navigator.vibrate?.(80);   // a short buzz: get ready (phones that can buzz)
});

// Manual jumpers: the fence is right there, press JUMP now for a perfect jump!
// A long buzz, and the button changes colour and text
socket.on('you:jumpNow', () => {
  const button = find('jump-button');
  if (button.disabled) return;   // already pressed for this fence

  button.textContent = 'JUMP NOW!';
  button.classList.add('now');
  showNews('NOW!');
  navigator.vibrate?.(300);
});

// Puts the JUMP button back to normal
function resetJumpButton() {
  const button = find('jump-button');
  button.disabled = true;
  button.textContent = 'JUMP';
  button.classList.remove('ready', 'now');
}

// How a jump went
socket.on('you:jumped', ({ result, timing }) => {
  resetJumpButton();

  const messages = {
    perfect: 'Perfect jump!',
    cleared: timing === 'early' ? 'A bit early, but cleared it!' : 'Cleared it!',
    stumbled: timing === 'missed' ? 'Too late! Stumbled!' : 'Stumbled!',
    fell: 'You fell!'
  };
  showNews(messages[result] || '');

  // Fallen horses can't boost any more
  if (result === 'fell') find('boost-button').disabled = true;
  if (result === 'fell') navigator.vibrate?.([200, 100, 200]);
});

// Boost done
socket.on('you:boostUsed', () => {
  find('boost-button').disabled = true;
  find('boost-button').textContent = 'BOOST USED';
  showNews('BOOOOST!');
});

// Other news: pulled a muscle, second wind, finished...
socket.on('you:news', ({ text }) => {
  showNews(text);
  if (/muscle|retired/.test(text)) find('boost-button').disabled = true;
  if (/finished/.test(text)) {
    find('boost-button').disabled = true;
    find('jump-button').disabled = true;
  }
});

// Our final result
socket.on('you:result', ({ text }) => {
  resultText = text;
  find('result-text').textContent = text;
});

// We've become the VIP (the old one left)
socket.on('you:vip', () => {
  isVip = true;
  updateVipButtons();
});

// The TV closed the game
socket.on('game:ended', () => {
  find('ended-text').textContent = 'The game has ended';
  showScreen('ended');
});

// Lost connection to the server
socket.on('disconnect', () => {
  find('ended-text').textContent = 'Lost connection';
  showScreen('ended');
});

// Reset the boost button whenever a new race begins
socket.on('race:state', ({ state }) => {
  if (state === 'trot') {
    find('boost-button').textContent = 'BOOST';
    resetJumpButton();
  }
});
