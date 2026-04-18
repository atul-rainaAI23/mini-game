#include "collision.hpp"
#include "models.hpp"

#include <boost/asio.hpp>
#include <boost/beast.hpp>

#include <cstdlib>
#include <iostream>
#include <memory>
#include <string>
#include <thread>

#include <nlohmann/json.hpp>

namespace asio = boost::asio;
namespace beast = boost::beast;
namespace http = beast::http;
using tcp = asio::ip::tcp;

namespace {

unsigned short envPortOrDefault(unsigned short def) {
	if (const char* p = std::getenv("PORT")) {
		try {
			const int v = std::stoi(p);
			if (v > 0 && v <= 65535) return static_cast<unsigned short>(v);
		} catch (...) {
		}
	}
	return def;
}

std::size_t envSizeOrDefault(const char* name, std::size_t def) {
	if (const char* p = std::getenv(name)) {
		try {
			const std::size_t v = static_cast<std::size_t>(std::stoull(p));
			if (v > 0) return v;
		} catch (...) {
		}
	}
	return def;
}

CollisionRequest parseRequest(const nlohmann::json& j) {
	CollisionRequest req;

	const auto& b = j.at("bullet");
	req.bullet.position.x = b.at("x").get<double>();
	req.bullet.position.y = b.at("y").get<double>();
	req.bullet.direction.x = b.at("dirX").get<double>();
	req.bullet.direction.y = b.at("dirY").get<double>();
	req.bullet.speed = b.at("speed").get<double>();

	if (b.contains("dt")) req.bullet.dtSec = b.at("dt").get<double>();
	if (b.contains("distance")) req.bullet.distance = b.at("distance").get<double>();
	if (b.contains("radius")) req.bullet.radius = b.at("radius").get<double>();

	if (j.contains("excludePlayerId")) req.excludePlayerId = j.at("excludePlayerId").get<std::string>();

	const auto& players = j.at("players");
	if (!players.is_array()) throw std::runtime_error("players must be an array");
	if (players.size() > MAX_PLAYERS_PER_REQUEST) throw std::runtime_error("too many players");

	req.players.reserve(players.size());
	for (const auto& p : players) {
		PlayerInput pl;
		pl.id = p.at("id").get<std::string>();
		pl.position.x = p.at("x").get<double>();
		pl.position.y = p.at("y").get<double>();
		pl.radius = p.at("radius").get<double>();
		req.players.push_back(std::move(pl));
	}

	return req;
}

nlohmann::json toJson(const CollisionResult& r) {
	nlohmann::json j;
	j["hit"] = r.hit;
	j["playerId"] = r.playerId ? nlohmann::json(*r.playerId) : nlohmann::json(nullptr);
	if (r.impactPoint) {
		j["impact"] = { {"x", r.impactPoint->x}, {"y", r.impactPoint->y} };
	} else {
		j["impact"] = nullptr;
	}
	j["t"] = r.t ? nlohmann::json(*r.t) : nlohmann::json(nullptr);
	return j;
}

http::response<http::string_body> makeJsonResponse(http::status status, const nlohmann::json& body, bool keepAlive) {
	http::response<http::string_body> res{status, 11};
	res.set(http::field::content_type, "application/json");
	res.keep_alive(keepAlive);
	res.body() = body.dump();
	res.prepare_payload();
	return res;
}

http::response<http::string_body> handleRequest(const http::request<http::string_body>& req) {
	const bool keepAlive = req.keep_alive();

	if (req.method() != http::verb::post || req.target() != "/collision/check") {
		return makeJsonResponse(http::status::not_found, { {"error", "not_found"} }, keepAlive);
	}

	if (req.body().size() > MAX_BODY_BYTES) {
		return makeJsonResponse(http::status::payload_too_large, { {"error", "payload_too_large"} }, keepAlive);
	}

	try {
		auto json = nlohmann::json::parse(req.body());
		if (!json.is_object()) throw std::runtime_error("body must be a JSON object");
		if (!json.contains("bullet") || !json.contains("players")) throw std::runtime_error("missing bullet/players");

		auto parsed = parseRequest(json);
		auto result = checkBulletCollision(parsed);
		return makeJsonResponse(http::status::ok, toJson(result), keepAlive);
	} catch (const std::exception& e) {
		return makeJsonResponse(http::status::bad_request, { {"error", "bad_request"}, {"message", e.what()} }, keepAlive);
	}
}

class Session : public std::enable_shared_from_this<Session> {
	tcp::socket socket_;
	beast::flat_buffer buffer_;
	http::request<http::string_body> req_;

public:
	explicit Session(tcp::socket socket) : socket_(std::move(socket)) {}

	void run() {
		doRead();
	}

private:
	void doRead() {
		req_ = {};
		http::async_read(socket_, buffer_, req_,
			beast::bind_front_handler(&Session::onRead, shared_from_this()));
	}

	void onRead(beast::error_code ec, std::size_t) {
		if (ec == http::error::end_of_stream) return doClose();
		if (ec) return;

		auto res = std::make_shared<http::response<http::string_body>>(handleRequest(req_));
		http::async_write(socket_, *res,
			beast::bind_front_handler(&Session::onWrite, shared_from_this(), res->need_eof(), res));
	}

	void onWrite(bool close, std::shared_ptr<http::response<http::string_body>> /*res*/, beast::error_code ec, std::size_t) {
		if (ec) return;
		if (close) return doClose();
		doRead();
	}

	void doClose() {
		beast::error_code ec;
		socket_.shutdown(tcp::socket::shutdown_send, ec);
	}
};

class Listener : public std::enable_shared_from_this<Listener> {
	asio::io_context& ioc_;
	tcp::acceptor acceptor_;

public:
	Listener(asio::io_context& ioc, tcp::endpoint endpoint) : ioc_(ioc), acceptor_(asio::make_strand(ioc)) {
		beast::error_code ec;

		acceptor_.open(endpoint.protocol(), ec);
		if (ec) throw beast::system_error(ec);

		acceptor_.set_option(asio::socket_base::reuse_address(true), ec);
		if (ec) throw beast::system_error(ec);

		acceptor_.bind(endpoint, ec);
		if (ec) throw beast::system_error(ec);

		acceptor_.listen(asio::socket_base::max_listen_connections, ec);
		if (ec) throw beast::system_error(ec);
	}

	void run() {
		doAccept();
	}

private:
	void doAccept() {
		acceptor_.async_accept(asio::make_strand(ioc_),
			beast::bind_front_handler(&Listener::onAccept, shared_from_this()));
	}

	void onAccept(beast::error_code ec, tcp::socket socket) {
		if (!ec) {
			std::make_shared<Session>(std::move(socket))->run();
		}
		doAccept();
	}
};

} // namespace

int main() {
	try {
		const auto port = envPortOrDefault(8081);
		const auto threads = envSizeOrDefault("THREADS", std::max<std::size_t>(1, std::thread::hardware_concurrency()));

		asio::io_context ioc{static_cast<int>(threads)};
		auto endpoint = tcp::endpoint{asio::ip::make_address("0.0.0.0"), port};

		std::make_shared<Listener>(ioc, endpoint)->run();

		std::vector<std::thread> pool;
		pool.reserve(threads > 0 ? threads - 1 : 0);
		for (std::size_t i = 1; i < threads; i++) {
			pool.emplace_back([&ioc] { ioc.run(); });
		}

		std::cerr << "collision-service listening on 0.0.0.0:" << port << " with " << threads << " threads\n";
		ioc.run();

		for (auto& t : pool) t.join();
		return 0;
	} catch (const std::exception& e) {
		std::cerr << "fatal: " << e.what() << "\n";
		return 1;
	}
}
