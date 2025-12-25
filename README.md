# Telegram HR Bot

Телеграм-бот для автоматизации HR-процессов: прием анкет, тестирование кандидатов, управление вакансиями.

## 🚀 Возможности

### Для соискателей:
- 📋 Информация о компании
- 💼 Просмотр актуальных вакансий
- 📝 Заполнение анкеты (пошаговый процесс)
- 📊 Прохождение тестов (множественный выбор, открытые вопросы)
- 📞 Контакты HR-отдела

### Для администраторов:
- 📋 Управление анкетами (просмотр, изменение статуса)
- 💼 Управление вакансиями (добавление, активация/деактивация)
- 📊 Просмотр результатов тестов
- ✏️ Оценка открытых вопросов с автоматическим пересчётом баллов

## 🛠 Технологии

- **Node.js** (ES6 modules)
- **Telegraf** - фреймворк для Telegram Bot API
- **PostgreSQL** - база данных
- **bcryptjs** - хеширование паролей
- **dotenv** - управление переменными окружения

## 📦 Установка

1. Клонируйте репозиторий:
```bash
git clone <your-repo-url>
cd telegram-hr-bot
```

2. Установите зависимости:
```bash
npm install
```

3. Создайте базу данных PostgreSQL:
```sql
CREATE DATABASE hr_bot;
CREATE USER bot_admin WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE hr_bot TO bot_admin;
```

4. Создайте файл `.env`:
```env
BOT_TOKEN=your_bot_token_here
DB_HOST=localhost
DB_PORT=5432
DB_NAME=hr_bot
DB_USER=bot_admin
DB_PASSWORD=your_password
ADMIN_PASSWORD_SALT_ROUNDS=10
```

5. Предоставьте права пользователю БД:
```sql
psql -U postgres -d hr_bot
GRANT ALL ON SCHEMA public TO bot_admin;
GRANT ALL ON ALL TABLES IN SCHEMA public TO bot_admin;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO bot_admin;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO bot_admin;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO bot_admin;
```

## 🚀 Запуск

Разработка (с автоперезагрузкой):
```bash
npm run dev
```

Продакшн:
```bash
npm start
```

## 👤 Доступ администратора

Для входа используйте команду `/admin_login` в боте.

## 📁 Структура проекта
```
telegram-hr-bot/
├── src/
│   ├── config/          # Конфигурация БД
│   ├── database/        # SQL скрипты и запросы
│   ├── handlers/        # Обработчики команд и кнопок
│   ├── middleware/      # Middleware для авторизации
│   ├── utils/           # Вспомогательные функции
│   ├── content/         # Текстовый контент
│   ├── tests/           # JSON файлы с тестами
│   └── bot.js           # Главный файл бота
├── .env                 # Переменные окружения (не в git)
├── .gitignore
├── package.json
└── README.md
```

## 🧪 Добавление тестов

Тесты создаются в формате JSON в папке `src/tests/`:
```json
{
  "id": "test_id",
  "name": "Название теста",
  "description": "Описание",
  "passing_score": 70,
  "questions": [
    {
      "id": 1,
      "question": "Вопрос?",
      "type": "multiple_choice",
      "options": ["Вариант 1", "Вариант 2"],
      "correct_answer": [0],
      "points": 10
    }
  ]
}
```

## 📝 TODO

- [ ] Статистика для админов
- [ ] Уведомления о новых анкетах
- [ ] Пагинация длинных списков
- [ ] Редактирование существующих вакансий
- [ ] Экспорт данных в CSV

## 📄 Лицензия

MIT