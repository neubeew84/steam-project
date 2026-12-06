from pathlib import Path
from fastapi.responses import FileResponse
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers.games import router as games_router
from routers.users import router as users_router
from routers.usergame import router as user_game_router



app = FastAPI(title="GameVault API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(users_router)
app.include_router(games_router)
app.include_router(user_game_router)


@app.get("/", include_in_schema=False)
def index():
    return FileResponse(Path(__file__).resolve().parents[1] / "frontend" / "index.html")
