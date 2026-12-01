// ============================================================
// NETWORK
// The TV's connection to the server. Everything to do with
// phones goes through here, so the scenes don't need to know
// how the messages travel.
//
// Other files use it like this:
//   import network from '../network.js';
//   network.players                  - everyone who's joined
//   network.events.on('action', ...) - a phone pressed something
//   network.sendToPlayer(id, 'you:horse', { number: 3 })
//   network.sendToAll('race:state', { state: 'race' })
// ============================================================

const network = {
  room: null,          // { code, joinAddress, joinLink, qrPicture } once the room exists
  players: new Map(),  // everyone who's joined: playerId -> { id, name, jumpMode, isVip }
  events: new Phaser.Events.EventEmitter(),   // scenes listen to this for news from phones
  socket: null,        // the live connection to the server

  // Connects to the server and makes a room. Only does it once:
  // calling it again just gives back the same room.
  // Gives back null if there's no server (e.g. opened with Live Server).
  async connect() {
    if (this.room) return this.room;

    // "io" comes from /socket.io/socket.io.js, which only exists when the server is running
    if (typeof io === 'undefined') return null;

    this.socket = io();
    this.listenToServer();

    // Ask the server for a room. Phones join at <this address>/play
    const joinAddress = window.location.origin + '/play';
    this.room = await new Promise(resolve => {
      this.socket.emit('host:createRoom', { joinAddress }, resolve);
    });
    return this.room;
  },

  // Sets up what happens when the server sends us something
  listenToServer() {
    // A phone joined
    this.socket.on('player:joined', player => {
      this.players.set(player.id, player);
      this.events.emit('playersChanged');
    });

    // A phone left (closed the page, lost signal...)
    this.socket.on('player:left', ({ playerId }) => {
      this.players.delete(playerId);
      this.events.emit('playerLeft', playerId);
      this.events.emit('playersChanged');
    });

    // Someone new is VIP (because the old VIP left)
    this.socket.on('player:vip', ({ playerId }) => {
      const player = this.players.get(playerId);
      if (player) player.isVip = true;
      this.events.emit('playersChanged');
    });

    // A phone pressed something: 'jumpMode', 'start', 'boost', 'jump' or 'backToLobby'
    this.socket.on('player:action', ({ playerId, type, value }) => {
      const player = this.players.get(playerId);
      if (!player) return;

      if (type === 'jumpMode') {
        player.jumpMode = value === 'manual' ? 'manual' : 'auto';
        this.events.emit('playersChanged');
      }

      this.events.emit('action', playerId, type, value);
    });
  },

  // Tells the server whether new phones may join (not during a race)
  setJoinable(joinable) {
    this.socket?.emit('host:setJoinable', joinable);
  },

  // Sends a message to one phone
  sendToPlayer(playerId, event, data = {}) {
    this.socket?.emit('host:toPlayer', { playerId, event, data });
  },

  // Sends a message to every phone
  sendToAll(event, data = {}) {
    this.socket?.emit('host:toAll', { event, data });
  },

  // Listens for a network event until the scene ends, then stops listening.
  // Without this, restarting a scene would leave old listeners running twice.
  //   scene    - the scene that's listening
  //   name     - e.g. 'action'
  //   callback - what to do
  listenWhileSceneRuns(scene, name, callback) {
    this.events.on(name, callback, scene);
    scene.events.once('shutdown', () => this.events.off(name, callback, scene));
  }
};

export default network;
