# GameVault

Бэкенд и простой веб-интерфейс для учёта игровой библиотеки: каталог игр, профили игроков, статус прохождения (backlog, playing, completed, dropped), счётчик часов и оценки.

## Стек
- Python 3.13, FastAPI
- SQLAlchemy 2.0, PostgreSQL 16
- Alembic
- Pydantic v2
- HTML / CSS / Vanilla JS

## Локальный запуск

Установите Docker с Compose и выполните из корня проекта:

```sh
docker compose up --build -d
```

Откройте http://localhost:3000 для работы с библиотекой или http://localhost:3000/docs для проверки API. При старте приложение ждёт готовности PostgreSQL и применяет миграции Alembic. Создайте игрока и игру, добавьте игру в библиотеку и обновите часы прохождения.

Команда `docker compose down` останавливает сервисы. Данные остаются в томе `pgdata`. При первом запуске создаётся пустая база PostgreSQL. Существующий файл SQLite сохраняется отдельно.

Для подключения к собственной базе задайте приложению `DATABASE_URL` в формате `postgresql+psycopg://user:password@host/dbname`.

После запуска выполните `python -m unittest discover -s tests`, чтобы проверить запись и повторное чтение прогресса через API.
