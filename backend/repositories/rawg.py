import httpx
import logging
from fastapi import HTTPException

logger = logging.getLogger(__name__)

async def search_game(query: str, api_key: str) -> list[dict]:
    async with httpx.AsyncClient(timeout=10) as client:
        try:
            response = await client.get(
                "https://api.rawg.io/api/games", 
                params={"key": api_key, "search": query, "page_size": 5}
            )
            response.raise_for_status()
        except httpx.HTTPStatusError as e:
            logger.error(f"RAWG API вернул ошибку со статусом {e.response.status_code}")
            raise HTTPException(status_code=502, detail="Ошибка внешнего сервиса игр")
        except httpx.RequestError:
            logger.error("Таймаут или сбой сети при подключении к RAWG API")
            raise HTTPException(status_code=503, detail="Сервис игр временно недоступен")
        
        raw_games = response.json().get("results", []) 

        return [
            {
                "rawg_id": game["id"],
                "title": game["name"],
                "released": game.get("released"),
                "cover_url": game.get("background_image"),
                "rating": game.get("rating"),
                "genres": [g["name"] for g in game.get("genres", [])],
            }
            for game in raw_games
        ]

async def search_game_by_id(game_id: int, api_key: str) -> dict:
    async with httpx.AsyncClient(timeout=10) as client:
        try:
            response = await client.get(
                f"https://api.rawg.io/api/games/{game_id}", 
                params={"key": api_key}
            )
            response.raise_for_status()
        except httpx.HTTPStatusError as e:
            if e.response.status_code == 404:
                raise HTTPException(status_code=404, detail="Игра не найдена в RAWG")
            logger.error(f"RAWG API вернул ошибку со статусом {e.response.status_code}")
            raise HTTPException(status_code=502, detail="Ошибка внешнего сервиса игр")
        except httpx.RequestError:
            logger.error("Таймаут или сбой сети при подключении к RAWG API")
            raise HTTPException(status_code=503, detail="Сервис игр временно недоступен")

        game = response.json()

        return {
            "rawg_id": game["id"],
            "title": game["name"],
            "released": game.get("released"),
            "cover_url": game.get("background_image"),
            "rating": game.get("rating"),
            "genres": [g["name"] for g in game.get("genres", [])],
        }

async def get_recommended_games(api_key: str) -> list[dict]:
    async with httpx.AsyncClient(timeout=10) as client:
        try:
            response = await client.get(
                "https://api.rawg.io/api/games",
                params={"key": api_key, "ordering": "-added", "page_size": 8},
            )
            response.raise_for_status()
        except httpx.HTTPStatusError as e:
            logger.error(f"RAWG API вернул ошибку со статусом {e.response.status_code}")
            raise HTTPException(status_code=502, detail="Ошибка внешнего сервиса игр")
        except httpx.RequestError:
            logger.error("Таймаут или сбой сети при подключении к RAWG API")
            raise HTTPException(status_code=503, detail="Сервис игр временно недоступен")

        raw_games = response.json().get("results", [])

        return [
            {
                "rawg_id": game["id"],
                "title": game["name"],
                "released": game.get("released"),
                "cover_url": game.get("background_image"),
                "rating": game.get("rating"),
                "genres": [g["name"] for g in game.get("genres", [])],
            }
            for game in raw_games
        ]