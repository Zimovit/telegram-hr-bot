import { mainMenuKeyboard } from "../utils/keyboards.js";
import { createUser, getAdminByTelegramId } from "../database/queries.js";

export const startHandler = async (ctx) => {
  try {
    // Получаем информацию о пользователе
    const { id: telegramId, username, first_name, last_name } = ctx.from;

    // Создаём или обновляем пользователя в БД
    await createUser(telegramId, username, first_name, last_name);

    // Проверяем, является ли пользователь админом
    const admin = await getAdminByTelegramId(telegramId);

    let welcomeMessage = `Добро пожаловать, ${
      first_name || username || "Гость"
    }! 👋\n\n`;

    if (admin) {
      welcomeMessage += `🔐 Вы авторизованы как администратор.\n\n`;
    }

    welcomeMessage += `Выберите нужный раздел из меню:

📋 <b>О компании</b> — узнайте о нас больше
💼 <b>Актуальные вакансии</b> — посмотрите открытые позиции
📝 <b>Заполнить анкету</b> — отправьте своё резюме
📊 <b>Пройти тестирование</b> — пройдите тест для оценки навыков
📞 <b>Связаться с HR</b> — получите контакты отдела кадров`;

    await ctx.reply(welcomeMessage, {
      parse_mode: "HTML",
      ...mainMenuKeyboard(),
    });
  } catch (error) {
    console.error("Ошибка в startHandler:", error);
    await ctx.reply("Произошла ошибка. Попробуйте позже.");
  }
};

export const mainMenuHandler = async (ctx) => {
  await ctx.reply("Главное меню:", mainMenuKeyboard());
};
