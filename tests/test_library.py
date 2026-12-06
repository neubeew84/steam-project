"""Run against a started GameVault instance with python -m unittest discover -s tests."""
import json
import os
import unittest
from urllib.request import Request, urlopen

BASE_URL = os.getenv("GAMEVAULT_URL", "http://localhost:3000")


def api(path, method="GET", payload=None):
    data = None if payload is None else json.dumps(payload).encode()
    request = Request(BASE_URL + path, data=data, method=method,
                      headers={"Content-Type": "application/json"})
    with urlopen(request, timeout=10) as response:
        body = response.read()
        return json.loads(body) if body else None


class LibraryTest(unittest.TestCase):
    def test_progress_survives_library_reload(self):
        player = api("/users", "POST", {"username": "test-player"})
        self.addCleanup(api, f"/users/{player['id']}", "DELETE")
        game = api("/games", "POST", {"title": "Test RPG", "genre": "rpg", "release_year": 2024})
        self.addCleanup(api, f"/games/{game['id']}", "DELETE")
        entry = api("/user-games", "POST", {"user_id": player["id"], "game_id": game["id"]})
        progress = {"status": "playing", "hours_played": 7, "rating": 8}
        api(f"/user-games/{entry['id']}", "PATCH", progress)
        reloaded = next(user for user in api("/users") if user["id"] == player["id"])
        self.assertEqual(reloaded["library"], [{**progress, "id": entry["id"], "game": game}])
