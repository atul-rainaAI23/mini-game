import './style.css'

import * as Phaser from 'phaser'
import { MAP_H, MAP_W } from './config.js'
import { LobbyScene } from './game/LobbyScene.js'
import { RoomScene } from './game/RoomScene.js'
import { MapScene } from './game/MapScene.js'
import { GameScene } from './game/Scene.js'

document.querySelector('#app').innerHTML = '<div id="game"></div>'

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#111827',
  dom: {
    createContainer: true,
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: MAP_W,
    height: MAP_H
  },
  scene: [LobbyScene, RoomScene, MapScene, GameScene],
})
