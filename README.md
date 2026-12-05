# GameVault

Бэкенд и простой веб-интерфейс для учёта игровой библиотеки: каталог игр, профили игроков, статус прохождения (backlog, playing, completed, dropped), счётчик часов и оценки.

## Стек
- Python 3.13, FastAPI
- SQLAlchemy 2.0, SQLite
- Alembic
- Pydantic v2
- HTML / CSS / Vanilla JS

## Запуск

```bash
git clone [https://github.com/neubeew84/steam-project.git](https://github.com/neubeew84/steam-project.git)
cd steam-project/backend

python -m venv venv
venv\Scripts\activate  # Linux/macOS: source venv/bin/activate
pip install -r requirements.txt

alembic upgrade head
uvicorn main:app --reload
```