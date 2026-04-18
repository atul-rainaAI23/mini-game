cmake_minimum_required(VERSION 3.16)
project(collision_service LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

find_package(Boost REQUIRED COMPONENTS system)

add_executable(collision-service
  src/main.cpp
  src/collision.cpp
)

target_include_directories(collision-service PRIVATE src)

target_link_libraries(collision-service PRIVATE Boost::system)

# nlohmann/json is header-only; prefer system package if available.
find_path(NLOHMANN_JSON_INCLUDE_DIR nlohmann/json.hpp)
if(NLOHMANN_JSON_INCLUDE_DIR)
  target_include_directories(collision-service PRIVATE ${NLOHMANN_JSON_INCLUDE_DIR})
else()
  message(FATAL_ERROR "nlohmann/json.hpp not found. Install nlohmann-json3-dev (Debian/Ubuntu) or provide the header.")
endif()
