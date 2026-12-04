/* START OF COMPILED CODE */

import Phaser from "phaser";
/* START-USER-IMPORTS */
/* END-USER-IMPORTS */

export default class Playground extends Phaser.Scene {

	constructor() {
		super("Playground");

		/* START-USER-CTR-CODE */
		// Write your code here.
		/* END-USER-CTR-CODE */
	}

	/** @returns {void} */
	editorCreate() {

		// grass
		this.add.image(1200, 750, "track");

		// hedge
		const hedge = this.add.image(1150, 750, "fence");
		hedge.scaleX = 0.74;
		hedge.scaleY = 0.74;

		// finishLine
		const finishLine = this.add.image(1650, 890, "finishLine");
		finishLine.scaleX = 0.75;
		finishLine.scaleY = 0.75;

		// horseAtTheBack
		const horseAtTheBack = this.add.sprite(700, 560, "geegee0", 2);
		horseAtTheBack.scaleX = 1.2;
		horseAtTheBack.scaleY = 1.2;
		horseAtTheBack.setOrigin(0.5, 1);

		// horseAtTheFront
		const horseAtTheFront = this.add.sprite(760, 1020, "geegee1", 2);
		horseAtTheFront.scaleX = 2;
		horseAtTheFront.scaleY = 2;
		horseAtTheFront.setOrigin(0.5, 1);

		// title
		const title = this.add.text(960, 80, "", {});
		title.setOrigin(0.5, 0.5);
		title.text = "Made in Phaser Editor! Open src/editor/Playground.scene, move things, save, refresh";
		title.setStyle({ "align": "center", "color": "#ffffff", "fontFamily": "Arial Black", "fontSize": "40px", "stroke": "#000000", "strokeThickness":8});

		this.horseAtTheBack = horseAtTheBack;
		this.horseAtTheFront = horseAtTheFront;

		this.events.emit("scene-awake");
	}

	/** @type {Phaser.GameObjects.Sprite} */
	horseAtTheBack;
	/** @type {Phaser.GameObjects.Sprite} */
	horseAtTheFront;

	/* START-USER-CODE */

	// Everything between START-USER-CODE and END-USER-CODE is yours:
	// Phaser Editor rewrites the rest of this file every time you save
	// the .scene file, so code written outside these markers gets lost.

	// Runs when the scene opens (open it with ?playground on the address)
	create() {
		// Build everything you placed in Phaser Editor
		this.editorCreate();

		// Make the two horses gallop (the animations are made in LoadingScene)
		this.horseAtTheBack.play("geegee0-gallop");
		this.horseAtTheFront.play("geegee1-gallop");
	}

	/* END-USER-CODE */
}

/* END OF COMPILED CODE */

// You can write more code here
