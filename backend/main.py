from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers.games import router as games_router
from routers.users import router as users_router
from routers.usergame import router as user_game_router
from routers.rawg import router as rawg_router
from routers.auth import router as auth_router
from routers.admin import router as admin_router


app = FastAPI(title="GameVault API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(users_router)
app.include_router(games_router)
app.include_router(user_game_router)
app.include_router(rawg_router)
app.include_router(auth_router)
app.include_router(admin_router)