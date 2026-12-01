// ============================================================
// SERVER
// A small program that runs on the computer (or Codespace), not in
// the browser. It does two jobs:
//
//   1. Hands out the game files: the TV page at "/" and the
//      phone page at "/play".
//   2. Passes messages between the TV and the phones, like a
//      postman. The TV runs the actual game; the server just
//      keeps track of rooms and who's in them.
//
// Start it with:   npm start
// ============================================================

const path = require('path');
const http = require('http');
const express = require('express');          // serves the files
const { Server } = require('socket.io');     // live messages between devices
const QRCode = require('qrcode');            // makes the QR code shown on the TV

const PORT = process.env.PORT || 3000;
const MAX_PLAYERS = 8;                        // most phones allowed in one room
const NAME_LENGTH = 12;                       // longest name allowed

// ----- Files -----
const app = express();
const publicFolder = path.join(__dirname, 'public');

app.use(express.static(publicFolder));                               // the TV page and game
app.use('/play', express.static(path.join(publicFolder, 'phone')));  // phone page files
app.get('/play', (req, res) => res.sendFile(path.join(publicFolder, 'phone', 'index.html')));

const server = http.createServer(app);
const io = new Server(server);

// ----- Rooms -----
// Each TV makes one room. Rooms are kept in here, looked up by their code.
//   code -> { hostId, vipId, joinable, players: Map(playerId -> { id, name, jumpMode }) }
const rooms = new Map();

// Makes a random 4-letter code that isn't already in use.
// Leaves out I and O, which look like 1 and 0.
function makeRoomCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code;
  do {
    code = '';
    for (let i = 0; i < 4; i++) code += letters[Math.floor(Math.random() * letters.length)];
  } while (rooms.has(code));
  return code;
}

// Runs every time a TV or phone connects. "socket" is that one connection.
io.on('connection', socket => {

  // ===== Messages from the TV =====

  // The TV wants a room. Reply with the code, the join address and a QR code picture
  socket.on('host:createRoom', async ({ joinAddress }, reply) => {
    const code = makeRoomCode();
    rooms.set(code, { hostId: socket.id, vipId: null, joinable: true, players: new Map() });
    socket.data = { role: 'host', code };

    const joinLink = `${joinAddress}?code=${code}`;
    const qrPicture = await QRCode.toDataURL(joinLink, { margin: 1, width: 320 });

    console.log(`Room ${code} created`);
    reply({ code, joinAddress, joinLink, qrPicture });
  });

  // The TV says whether new players can join (no joining mid-race)
  socket.on('host:setJoinable', joinable => {
    const room = hostRoom(socket);
    if (room) room.joinable = joinable;
  });

  // The TV sends a message to ONE phone
  socket.on('host:toPlayer', ({ playerId, event, data }) => {
    const room = hostRoom(socket);
    if (room && room.players.has(playerId)) io.to(playerId).emit(event, data);
  });

  // The TV sends a message to EVERY phone in its room
  socket.on('host:toAll', ({ event, data }) => {
    if (hostRoom(socket)) io.to(socket.data.code).emit(event, data);
  });

  // ===== Messages from a phone =====

  // A phone wants to join with a code and a name
  socket.on('player:join', ({ code, name }, reply) => {
    code = String(code || '').trim().toUpperCase();
    name = String(name || '').trim().slice(0, NAME_LENGTH);
    const room = rooms.get(code);

    // Say no if anything's wrong
    if (!room) return reply({ error: 'No game with that code' });
    if (!room.joinable) return reply({ error: 'That race has already started. Wait for the next one!' });
    if (!name) return reply({ error: 'Please enter a name' });
    if (room.players.size >= MAX_PLAYERS) return reply({ error: 'Sorry, the game is full' });
    const nameTaken = [...room.players.values()].some(p => p.name.toLowerCase() === name.toLowerCase());
    if (nameTaken) return reply({ error: 'Someone already has that name' });

    // Add them. The first player in is the VIP (the one who starts the race)
    const player = { id: socket.id, name, jumpMode: 'auto' };
    room.players.set(socket.id, player);
    if (!room.vipId) room.vipId = socket.id;

    socket.data = { role: 'player', code };
    socket.join(code);   // put the phone in the room's group, for "send to all"

    const isVip = room.vipId === socket.id;
    io.to(room.hostId).emit('player:joined', { ...player, isVip });
    console.log(`${name} joined ${code}`);
    reply({ ok: true, name, isVip });
  });

  // A phone pressed something (boost, jump, start, change jump mode...).
  // Pass it on to the TV, which decides what happens.
  socket.on('player:action', ({ type, value }) => {
    const room = playerRoom(socket);
    if (!room) return;

    // Only the VIP may start the race or go back to the lobby
    const vipOnly = type === 'start' || type === 'backToLobby';
    if (vipOnly && room.vipId !== socket.id) return;

    // Remember jump mode here too
    if (type === 'jumpMode') room.players.get(socket.id).jumpMode = value === 'manual' ? 'manual' : 'auto';

    io.to(room.hostId).emit('player:action', { playerId: socket.id, type, value });
  });

  // ===== Someone disconnected =====
  socket.on('disconnect', () => {
    const { role, code } = socket.data || {};
    const room = rooms.get(code);
    if (!room) return;

    if (role === 'host') {
      // The TV closed: end the game for everyone
      io.to(code).emit('game:ended');
      rooms.delete(code);
      console.log(`Room ${code} closed`);
    }

    if (role === 'player') {
      room.players.delete(socket.id);
      io.to(room.hostId).emit('player:left', { playerId: socket.id });

      // If the VIP left, the next player becomes VIP
      if (room.vipId === socket.id) {
        const next = room.players.keys().next().value || null;
        room.vipId = next;
        if (next) {
          io.to(next).emit('you:vip');
          io.to(room.hostId).emit('player:vip', { playerId: next });
        }
      }
    }
  });
});

// The room this TV owns (or nothing)
function hostRoom(socket) {
  const room = rooms.get(socket.data?.code);
  return room && room.hostId === socket.id ? room : null;
}

// The room this phone is in (or nothing)
function playerRoom(socket) {
  const room = rooms.get(socket.data?.code);
  return room && room.players.has(socket.id) ? room : null;
}

server.listen(PORT, () => {
  console.log(`Gee-Gees running: open http://localhost:${PORT} on the TV`);
});
