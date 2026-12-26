from fastapi import APIRouter, Query, Depends
from config import settings
from repositories.rawg import search_game, search_game_by_id, get_recommended_games
from models import GenreEnum
from sqlalchemy.orm import Session
import crud
from database import get_db
from schemas import GameRead
from dependencies import UserAdminDep

router = APIRouter(prefix="/rawg", tags=["RAWG"])

@router.get("/search")
async def search_rawg_games(user: UserAdminDep, q: str = Query(..., min_length=2)):
    return await search_game(query=q, api_key=settings.rawg_api_key)

def extract_game_field(rawg_data: dict) -> tuple[int, GenreEnum]:
    released = rawg_data.get("released")

    if released:
        release_year = int(released[:4])
    else:
        release_year = 0

    for g in rawg_data.get("genres", []):
        try:
            return release_year, GenreEnum(g.lower())
        except ValueError:
            continue

    return release_year, GenreEnum.indie

@router.post("/import/{rawg_id}", response_model=GameRead)
async def import_rawg_game(user: UserAdminDep, rawg_id: int, session: Session = Depends(get_db)):
    existing_game = crud.get_game_by_rawg_id(session, rawg_id=rawg_id)
    if existing_game is not None:
        return existing_game

    rawg_data = await search_game_by_id(game_id=rawg_id, api_key=settings.rawg_api_key)
    release_year, genre = extract_game_field(rawg_data)

    return crud.create_game(
        session=session,
        title=rawg_data["title"],
        genre=genre,
        release_year=release_year,
        rawg_id=rawg_data["rawg_id"],
        cover_url=rawg_data.get("cover_url"),
    )

@router.get("/recommendations")
async def get_rawg_recommendations():
    return await get_recommended_games(api_key=settings.rawg_api_key)