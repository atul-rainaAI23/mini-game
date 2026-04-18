#pragma once

#include <cstddef>
#include <optional>
#include <string>
#include <vector>

struct Vec2 {
	double x = 0;
	double y = 0;
};

struct BulletInput {
	Vec2 position;
	Vec2 direction; // expected normalized, but we will normalize defensively
	double speed = 0; // units/sec
	// How far the bullet travels for this check.
	// Prefer providing dtSec for deterministic results.
	std::optional<double> dtSec;
	std::optional<double> distance;
	double radius = 0; // optional; 0 means point bullet
};

struct PlayerInput {
	std::string id;
	Vec2 position;
	double radius = 0;
};

struct CollisionRequest {
	BulletInput bullet;
	std::vector<PlayerInput> players;
	std::optional<std::string> excludePlayerId;
};

struct CollisionResult {
	bool hit = false;
	std::optional<std::string> playerId;
	std::optional<Vec2> impactPoint;
	std::optional<double> t; // 0..1 along segment
};

constexpr std::size_t MAX_PLAYERS_PER_REQUEST = 256;
constexpr std::size_t MAX_BODY_BYTES = 64 * 1024;
