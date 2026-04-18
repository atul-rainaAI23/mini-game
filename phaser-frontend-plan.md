# 🎮 Phaser Frontend Plan (Multiplayer Game)

## 🧠 Overview

This document defines the frontend architecture for a real-time multiplayer shooting game using **Phaser** as the game engine, connected to a **NestJS backend** and a **C++ collision microservice**.

---

## 🏗️ System Architecture

```
Browser (Phaser Game Client)
        ↓ WebSocket (real-time events)
NestJS Game Server
        ↓ HTTP
C++ Collision Microservice
```

---

## 🎯 Frontend Responsibilities

The Phaser frontend is responsible for:

### ✅ Rendering

- Players
- Bullets
- Map / environment
- Animations (hit, explosion, death)

### ✅ Input Handling

- Movement (WASD)
- Shooting (mouse / space)
- Sending actions to server

### ❌ NOT responsible for

- Collision logic
- Game rules
- Health calculations
- Authority decisions

---

## 📁 Project Structure

```
game-client/
├── index.html
├── src/
│   ├── main.js
│   ├── game/
│   │   ├── Scene.js
│   │   ├── Player.js
│   │   ├── Bullet.js
│   ├── network/
│   │   ├── socket.js
│   │   ├── events.js
│   ├── config.js
```

---

## ⚙️ Core Game Flow

### 1) Player Movement

**Client**
- Player moves instantly for smooth experience
- Position sent to server periodically

Example payload:

```json
{
  "type": "move",
  "x": 120,
  "y": 250,
  "direction": "up"
}
```

**Server**
- Validates movement
- Broadcasts updated state

### 2) Shooting System

**Client**
- Player shoots bullet locally (instant feedback)
- Sends `shoot` event to server

Example payload:

```json
{
  "type": "shoot",
  "playerId": "p1",
  "direction": { "x": 1, "y": 0 }
}
```

**Backend Flow**
1. NestJS receives shoot event
2. Sends bullet data to C++ microservice
3. C++ calculates collision
4. Returns result (hit / miss)

**Response from server (example)**

```json
{
  "type": "hit",
  "bulletId": "b123",
  "hitPlayerId": "p2",
  "damage": 25
}
```

---

## 🌐 WebSocket Event Design

### Client → Server

- `move`
- `shoot`
- `join_game`

### Server → Client

- `state_update`
- `player_joined`
- `hit_event`
- `player_died`

---

## 🧠 Game Scene Responsibilities

The Phaser Scene handles:

- Rendering players
- Rendering bullets
- Updating positions
- Playing animations

But does **not** handle:

- Physics
- Collision logic
- Game rules

---

## ⚡ Sync Strategy

### Server Authoritative Model

**Server decides**:

- Hit / miss
- Damage
- Death
- Position correction

**Client does**:

- Movement prediction
- Visual updates
- Input sending

---

## 🔁 Update Frequencies

| System | Rate |
|---|---|
| Input send | 20–50 ms |
| Game state update | 10–20 / sec |
| Rendering | 60 FPS |

---

## 🎮 Game Development Phases

### 🟢 Phase 1: Basic Phaser Setup

- Create canvas
- Render player
- Add movement (WASD)

### 🟡 Phase 2: Networking

- Connect WebSocket to NestJS
- Send player movement
- Receive game state

### 🔵 Phase 3: Multiplayer Sync

- Render multiple players
- Sync positions in real-time

### 🔴 Phase 4: Shooting System

- Bullet rendering
- Shoot event system
- Backend + C++ collision integration

### ⚫ Phase 5: Polish

- Animations (hit, death, explosion)
- Health system
- UI (score, health bar)

---

## 🧱 Recommended Tech Stack

### Frontend

- Phaser (game engine)
- `socket.io-client` or WebSocket API

### Backend

- NestJS (WebSocket gateway)

### Physics Engine

- C++ microservice (collision system)

---

## 🚀 Key Architecture Rule

The backend is the authority. The frontend is only a visual + input layer.

---

## 📌 Final Summary

This frontend will:

- Render a real-time multiplayer game
- Communicate with NestJS backend
- Reflect server-authoritative game state
- Stay lightweight and fast

---

## 🔥 Next Steps

- Build Phaser project structure
- Implement WebSocket connection
- Create movement system
- Add shooting + server sync
