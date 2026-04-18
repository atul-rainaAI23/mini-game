#include "collision.hpp"

#include <algorithm>
#include <cmath>
#include <limits>

namespace {

inline bool isFinite(double v) {
	return std::isfinite(v);
}

inline double dot(const Vec2& a, const Vec2& b) {
	return a.x * b.x + a.y * b.y;
}

inline Vec2 sub(const Vec2& a, const Vec2& b) {
	return {a.x - b.x, a.y - b.y};
}

inline Vec2 add(const Vec2& a, const Vec2& b) {
	return {a.x + b.x, a.y + b.y};
}

inline Vec2 mul(const Vec2& a, double s) {
	return {a.x * s, a.y * s};
}

inline double length(const Vec2& v) {
	return std::hypot(v.x, v.y);
}

// Returns earliest t in [0, 1] where the segment p0->p1 intersects circle(center, r).
// If no intersection, returns nullopt.
std::optional<double> segmentCircleHitT(const Vec2& p0, const Vec2& p1, const Vec2& center, double r) {
	const Vec2 d = sub(p1, p0);
	const Vec2 f = sub(p0, center);

	const double a = dot(d, d);
	if (a <= 1e-18) {
		// Degenerate segment: treat as point.
		const double dist = length(sub(p0, center));
		return dist <= r ? std::optional<double>(0.0) : std::nullopt;
	}

	const double b = 2.0 * dot(f, d);
	const double c = dot(f, f) - r * r;

	const double disc = b * b - 4.0 * a * c;
	if (disc < 0.0) return std::nullopt;

	const double sqrtDisc = std::sqrt(std::max(0.0, disc));
	const double t1 = (-b - sqrtDisc) / (2.0 * a);
	const double t2 = (-b + sqrtDisc) / (2.0 * a);

	// We want the earliest intersection within the segment.
	double t = std::numeric_limits<double>::infinity();
	if (t1 >= 0.0 && t1 <= 1.0) t = std::min(t, t1);
	if (t2 >= 0.0 && t2 <= 1.0) t = std::min(t, t2);
	if (!std::isfinite(t)) return std::nullopt;
	return t;
}

} // namespace

CollisionResult checkBulletCollision(const CollisionRequest& req) {
	CollisionResult out;

	// Validate bullet values (defensive: keep service stable for bad input).
	if (!isFinite(req.bullet.position.x) || !isFinite(req.bullet.position.y) ||
		!isFinite(req.bullet.direction.x) || !isFinite(req.bullet.direction.y) ||
		!isFinite(req.bullet.speed) || req.bullet.speed < 0.0) {
		return out;
	}

	const double dirLen = length(req.bullet.direction);
	if (!std::isfinite(dirLen) || dirLen < 1e-12) return out;
	const Vec2 dir = {req.bullet.direction.x / dirLen, req.bullet.direction.y / dirLen};

	double distance = 0.0;
	if (req.bullet.distance && isFinite(*req.bullet.distance) && *req.bullet.distance >= 0.0) {
		distance = *req.bullet.distance;
	} else if (req.bullet.dtSec && isFinite(*req.bullet.dtSec) && *req.bullet.dtSec >= 0.0) {
		distance = req.bullet.speed * (*req.bullet.dtSec);
	} else {
		// Reasonable default for real-time ticks if caller doesn't provide dt.
		distance = req.bullet.speed * (1.0 / 60.0);
	}

	const Vec2 p0 = req.bullet.position;
	const Vec2 p1 = add(p0, mul(dir, distance));
	const double bulletRadius = (isFinite(req.bullet.radius) && req.bullet.radius > 0.0) ? req.bullet.radius : 0.0;

	std::optional<double> bestT;
	std::optional<std::string> bestPlayer;

	for (const auto& p : req.players) {
		if (req.excludePlayerId && p.id == *req.excludePlayerId) continue;
		if (p.id.empty()) continue;
		if (!isFinite(p.position.x) || !isFinite(p.position.y) || !isFinite(p.radius) || p.radius < 0.0) continue;

		const double r = p.radius + bulletRadius;
		const auto t = segmentCircleHitT(p0, p1, p.position, r);
		if (!t) continue;
		if (!bestT || *t < *bestT) {
			bestT = *t;
			bestPlayer = p.id;
		}
	}

	if (bestT && bestPlayer) {
		out.hit = true;
		out.playerId = *bestPlayer;
		out.t = *bestT;
		out.impactPoint = add(p0, mul(sub(p1, p0), *bestT));
	}

	return out;
}
