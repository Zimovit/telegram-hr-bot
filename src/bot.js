import { Telegraf, Markup } from "telegraf";
import dotenv from "dotenv";
import { testConnection, closePool, initDatabase } from "./config/database.js";
import { startHandler, mainMenuHandler } from "./handlers/start.js";
import { aboutHandler } from "./handlers/about.js";
import { contactHandler } from "./handlers/contact.js";
import {
  vacanciesHandler,
  vacancyDetailHandler,
  backToVacanciesHandler,
} from "./handlers/vacancies.js";
import {
  applicationStartHandler,
  applyForVacancyHandler,
  applicationTextHandler,
  confirmApplicationHandler,
  cancelApplicationHandler,
  isFillingApplication,
} from "./handlers/application.js";
import {
  testingStartHandler,
  startTestHandler,
  answerMultipleChoiceHandler,
  toggleAnswerHandler,
  submitMultipleChoiceHandler,
  answerOpenHandler,
  isTakingTest,
} from "./handlers/testing.js";
import {
  adminLoginHandler,
  adminLoginTextHandler,
  isLoggingIn,
  cancelAdminLogin,
  adminMainMenuHandler,
  adminLogoutHandler,
} from "./handlers/admin.js";
import {
  applicationsMenuHandler,
  getApplicationsListHandler,
  backToApplicationsMenuHandler,
  viewApplicationHandler,
  changeApplicationStatusHandler,
} from "./handlers/adminApplications.js";
import {
  vacanciesAdminMenuHandler,
  getVacanciesListHandler,
  backToVacanciesMenuHandler,
  viewVacancyAdminHandler,
  toggleVacancyStatusHandler,
  startAddVacancyHandler,
  addVacancyTextHandler,
  isAddingVacancy,
  cancelAddVacancy
} from './handlers/adminVacancies.js';
import {
  testsAdminMenuHandler,
  getTestsListHandler,
  backToTestsMenuHandler,
  viewTestResultHandler,
  startGradingHandler,
  gradingTextHandler,
  isGrading,
  cancelGrading
} from './handlers/adminTests.js';

dotenv.config();

const bot = new Telegraf(process.env.BOT_TOKEN);

// Проверка подключения к БД при запуске
const initBot = async () => {
  const dbConnected = await testConnection();

  if (!dbConnected) {
    console.error("Не удалось подключиться к базе данных. Бот не запущен.");
    process.exit(1);
  }

  // Инициализация структуры БД
  await initDatabase();

  console.log("🚀 Инициализация бота...");
};

// Команды
bot.start(startHandler);
bot.command("menu", mainMenuHandler);
bot.command("admin_login", adminLoginHandler);
bot.command('cancel', async (ctx) => {
  const telegramId = ctx.from.id;
  if (isLoggingIn(telegramId)) {
    cancelAdminLogin(telegramId);
    await ctx.reply('❌ Вход отменён.', Markup.removeKeyboard());
  } else if (isAddingVacancy(telegramId)) {
    cancelAddVacancy(telegramId);
    await ctx.reply('❌ Добавление вакансии отменено.');
  } else if (isGrading(telegramId)) {
    cancelGrading(telegramId);
    await ctx.reply('❌ Оценка отменена.');
  }
});

// Обработчики кнопок главного меню
bot.hears("🏠 Главное меню", mainMenuHandler);
bot.hears("📋 О компании", aboutHandler);
bot.hears("💼 Актуальные вакансии", vacanciesHandler);
bot.hears("📞 Связаться с HR", contactHandler);
bot.hears("📝 Заполнить анкету", applicationStartHandler);
bot.hears("📊 Пройти тестирование", testingStartHandler);

// Админские кнопки (временные заглушки)
bot.hears("📋 Анкеты", applicationsMenuHandler);
bot.hears('💼 Вакансии', vacanciesAdminMenuHandler);
bot.hears('📊 Результаты тестов', testsAdminMenuHandler);
bot.hears("📈 Статистика", async (ctx) => {
  await ctx.reply("🚧 Раздел в разработке");
});
bot.hears("👤 Мой профиль", adminMainMenuHandler);
bot.hears("🚪 Выход", adminLogoutHandler);

// Обработчики callback-кнопок для вакансий
bot.action(/^vacancy_(\d+)$/, vacancyDetailHandler);
bot.action("vacancies_list", backToVacanciesHandler);

// Обработчики callback-кнопок для анкет
bot.action(/^apply_(\d+)$/, applyForVacancyHandler);
bot.action("confirm_application", confirmApplicationHandler);
bot.action("cancel_application", cancelApplicationHandler);

// Обработчики callback-кнопок для результатов тестов
bot.action('tests_menu', backToTestsMenuHandler);
bot.action(/^tests_(all|passed|failed|need_grading)$/, getTestsListHandler);
bot.action(/^test_view_(\d+)$/, viewTestResultHandler);
bot.action(/^test_grade_(\d+)$/, startGradingHandler);

// Обработчики callback-кнопок для тестов
bot.action(/^test_(\w+)$/, startTestHandler);
bot.action(/^answer_mc_(\w+)_(\d+)_(\d+)$/, answerMultipleChoiceHandler);
bot.action(/^toggle_(\w+)_(\d+)_(\d+)$/, toggleAnswerHandler);
bot.action(/^submit_mc_(\w+)_(\d+)$/, submitMultipleChoiceHandler);

// Обработчики callback-кнопок для админских анкет
bot.action("apps_menu", backToApplicationsMenuHandler);
bot.action(
  /^apps_(all|pending|accepted|rejected)$/,
  getApplicationsListHandler
);
bot.action(/^app_view_(\d+)$/, viewApplicationHandler);
bot.action(
  /^app_status_(\d+)_(pending|accepted|rejected)$/,
  changeApplicationStatusHandler
);

// Обработчики callback-кнопок для админских вакансий
bot.action('vac_menu', backToVacanciesMenuHandler);
bot.action(/^vac_(all|active|inactive)$/, getVacanciesListHandler);
bot.action(/^vac_view_(\d+)$/, viewVacancyAdminHandler);
bot.action(/^vac_toggle_(\d+)$/, toggleVacancyStatusHandler);
bot.action('vac_add', startAddVacancyHandler);

// Обработчик текстовых сообщений (для заполнения анкеты, открытых вопросов тестов и входа админа)
bot.on('text', async (ctx, next) => {
  const telegramId = ctx.from.id;
  
  // Если админ проходит процесс входа
  if (isLoggingIn(telegramId)) {
    const handled = await adminLoginTextHandler(ctx);
    if (handled) return;
  }
  
  // Если админ добавляет вакансию
  if (isAddingVacancy(telegramId)) {
    const handled = await addVacancyTextHandler(ctx);
    if (handled) return;
  }
  
  // Если админ оценивает открытые вопросы
  if (isGrading(telegramId)) {
    const handled = await gradingTextHandler(ctx);
    if (handled) return;
  }
  
  // Если пользователь проходит тест и отвечает на открытый вопрос
  if (isTakingTest(telegramId)) {
    const handled = await answerOpenHandler(ctx, telegramId);
    if (handled) return;
  }
  
  // Если пользователь заполняет анкету
  if (isFillingApplication(telegramId)) {
    await applicationTextHandler(ctx);
  } else {
    await next();
  }
});

// Graceful shutdown
const shutdown = async (signal) => {
  console.log(`\n${signal} получен. Завершение работы...`);
  bot.stop(signal);
  await closePool();
  process.exit(0);
};

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

// Запуск бота
initBot().then(() => {
  bot.launch();
  console.log("✅ Бот запущен и готов к работе!");
});

export default bot;
