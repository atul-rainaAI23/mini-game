# Build stage
FROM ubuntu:24.04 AS build

RUN apt-get update \
  && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    build-essential cmake pkg-config \
    libboost-system-dev \
    nlohmann-json3-dev \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY . .

RUN cmake -S . -B build -DCMAKE_BUILD_TYPE=Release \
  && cmake --build build -j

# Runtime stage
FROM ubuntu:24.04

RUN apt-get update \
  && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    libboost-system1.83.0 \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=build /app/build/collision-service /usr/local/bin/collision-service

ENV PORT=8081
EXPOSE 8081

CMD ["/usr/local/bin/collision-service"]
