// Client -> Server
export const C_JOIN_GAME = 'joinGame'
export const C_CREATE_ROOM = 'createRoom'
export const C_JOIN_ROOM = 'joinRoom'
export const C_MOVE = 'move'
export const C_SHOOT = 'shoot'
export const C_READY = 'ready'
export const C_SELECT_MAP = 'selectMap'
export const C_START_GAME = 'startGame'

// Server -> Client
export const S_JOINED = 'joined'
export const S_GAME_STATE = 'gameState'
export const S_BULLET_HIT = 'bulletHit'
export const S_GAME_START = 'gameStart'
export const S_GAME_END = 'gameEnd'
export const S_PLAYER_JOINED = 'playerJoined'
export const S_ROOM_UPDATED = 'roomUpdated'
export const S_MAP_SELECTED = 'mapSelected'
