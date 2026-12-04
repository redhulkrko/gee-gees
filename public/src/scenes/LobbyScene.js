// ============================================================
// LOBBY SCENE
// The "waiting room" shown on the TV before each race.
// Shows the room code and a QR code for phones to join, and a
// list of everyone who's joined.
//
// The race starts when:
//   - the VIP (first player to join) presses "Everybody's in" on their phone, or
//   - someone presses ENTER on the TV's keyboard
// ============================================================

import network from '../network.js';

// The middle of the left half of the screen, where the joining details go
const LEFT_MIDDLE = 600;

export default class LobbyScene extends Phaser.Scene {
  constructor() {
    super('LobbyScene');
  }

  // Runs when the lobby opens
  async create() {
    const { width } = this.scale;

    // Phaser reuses this scene each time we come back to the lobby,
    // so reset anything left over from last time
    this.starting = false;
    this.cameras.main.setBackgroundColor('#1d5c2e');   // dark green

    // Title
    this.add.text(width / 2, 90, 'GEE-GEES', textStyle(110, '#ffffff')).setOrigin(0.5);

    // Left half of the screen: how to join.
    // Message while connecting (replaced once the room is ready)
    this.joinInfo = this.add.text(LEFT_MIDDLE, 260, 'Connecting...', textStyle(40, '#ffffff')).setOrigin(0.5);

    // Right half of the screen: the list of players
    this.add.text(1200, 200, 'Players', textStyle(48, '#ffe066'));
    this.playerList = this.add.text(1200, 280, '', { ...textStyle(40, '#ffffff', 16), align: 'left' });

    // Instructions at the bottom
    this.startHint = this.add.text(width / 2, 1030, '', textStyle(36, '#ffe066')).setOrigin(0.5);

    // Warn if some pictures are missing and stand-ins are being used
    const missing = this.registry.get('missingPictures') || [];
    if (missing.length) {
      this.add.text(20, 20,
        `Using stand-in pictures for ${missing.length} missing picture(s), e.g. "${missing[0]}". Check public/assets/asset-pack.json`,
        { fontFamily: 'Arial', fontSize: '22px', color: '#ffb3b3' });
    }

    // Keyboard: ENTER starts the race (handy for testing without phones)
    this.input.keyboard.on('keydown-ENTER', () => this.startRace());

    // When phones join, leave or press something
    network.listenWhileSceneRuns(this, 'playersChanged', () => this.showPlayers());
    network.listenWhileSceneRuns(this, 'action', (playerId, type) => {
      if (type === 'start') this.startRace();
    });

    // Connect to the server and get a room
    const room = await network.connect();
    if (!this.scene.isActive()) return;   // the scene closed while we waited

    if (!room) {
      this.joinInfo.setText('No server found.\nRun "npm start" and open the address it shows.\n(Press ENTER to race without phones)');
      this.joinInfo.setPosition(width / 2, 450);
      return;
    }

    network.setJoinable(true);
    network.sendToAll('race:state', { state: 'lobby' });
    this.showJoinInfo(room);
    this.showPlayers();
  }

  // Shows how to join: the address, the code and a QR code
  showJoinInfo(room) {
    this.joinInfo.setText(`On your phone, go to:\n${room.joinAddress}\nand enter the code:`);

    // Long addresses (like Codespaces ones) need smaller writing to fit
    if (room.joinAddress.length > 35) this.joinInfo.setFontSize(24);
    this.add.text(LEFT_MIDDLE, 440, room.code, textStyle(140, '#ffe066')).setOrigin(0.5);

    // The QR code arrives as a picture in text form. Turn it into a picture Phaser can show
    const showQr = () => this.add.image(LEFT_MIDDLE, 740, 'qrCode');
    if (this.textures.exists('qrCode')) {
      showQr();
    } else {
      this.textures.once('addtexture-qrCode', showQr);
      this.textures.addBase64('qrCode', room.qrPicture);
    }
    this.add.text(LEFT_MIDDLE, 935, 'or scan me', textStyle(30, '#ffffff')).setOrigin(0.5);
  }

  // Updates the list of players on screen
  showPlayers() {
    const players = [...network.players.values()];

    if (players.length === 0) {
      this.playerList.setText('Waiting for players...');
    } else {
      this.playerList.setText(players.map(player => {
        const crown = player.isVip ? '  (VIP)' : '';
        const jumping = player.jumpMode === 'manual' ? 'manual jumps' : 'auto jumps';
        return `${player.name}${crown}\n   ${jumping}`;
      }).join('\n'));
    }

    const vip = players.find(player => player.isVip);
    this.startHint.setText(vip
      ? `${vip.name}: press "Everybody's in" when everyone has joined`
      : 'Press ENTER to start');
  }

  // Off to the races!
  startRace() {
    if (this.starting) return;   // only once
    this.starting = true;

    network.setJoinable(false);   // no joining mid-race
    this.scene.start('RaceScene');
  }
}

// A text style, so all the text looks the same.
//   size  - font size in pixels
//   color - e.g. '#ffffff' (white)
//   gap   - extra space between lines
function textStyle(size, color, gap = 0) {
  return {
    fontFamily: 'Arial Black, Arial, sans-serif',
    fontSize: size + 'px',
    color,
    align: 'center',
    lineSpacing: gap,
    stroke: '#000000',
    strokeThickness: Math.round(size / 8)
  };
}
