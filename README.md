# GameVault

У каждого игрока своя библиотека. Можно добавить игру из общего каталога, отметить, пройдена ли она, записать часы и поставить оценку.

## Запуск

Из корня проекта запусти API и PostgreSQL:

```sh
docker compose up -d --build
```

Открой `frontend/index.html` через Live Server в VS Code. [Документация API](http://localhost:8000/docs).

При первом запуске PostgreSQL иногда поднимается дольше, чем бэкенд. Если в логах бэкенда появилось Connection refused, подожди пару секунд и перезапусти его:
```sh
docker compose restart backend
```