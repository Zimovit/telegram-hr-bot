import bcrypt from 'bcryptjs';
import { Markup } from 'telegraf';
import { getAdminByUsername, linkAdminToTelegram, getAdminByTelegramId } from '../database/queries.js';

// Хранилище состояний входа админа
const adminLoginStates = new Map();

// Клавиатура админского меню
export const adminMenuKeyboard = () => {
  return Markup.keyboard([
    ['📋 Анкеты', '💼 Вакансии'],
    ['📊 Результаты тестов', '📈 Статистика'],
    ['👤 Мой профиль', '🚪 Выход']
  ]).resize();
};

// Команда /admin_login
export const adminLoginHandler = async (ctx) => {
  const telegramId = ctx.from.id;
  
  // Проверяем, может пользователь уже админ
  const existingAdmin = await getAdminByTelegramId(telegramId);
  if (existingAdmin) {
    await ctx.reply('Вы уже авторизованы как администратор!', adminMenuKeyboard());
    return;
  }
  
  adminLoginStates.set(telegramId, {
    step: 'username'
  });
  
  await ctx.reply(
    '<b>🔐 Вход в админ-панель</b>\n\nВведите ваш логин:',
    { parse_mode: 'HTML', ...Markup.removeKeyboard() }
  );
};

// Обработка текста при входе админа
export const adminLoginTextHandler = async (ctx) => {
  const telegramId = ctx.from.id;
  const state = adminLoginStates.get(telegramId);
  
  if (!state) return false;
  
  if (state.step === 'username') {
    const username = ctx.message.text.trim();
    
    // Проверяем, существует ли такой админ
    const admin = await getAdminByUsername(username);
    
    if (!admin) {
      await ctx.reply('❌ Администратор с таким логином не найден.\n\nВведите логин ещё раз или /cancel для отмены:');
      return true;
    }
    
    state.username = username;
    state.step = 'password';
    
    await ctx.reply('Введите пароль:');
    return true;
    
  } else if (state.step === 'password') {
    const password = ctx.message.text;
    const username = state.username;
    
    // Получаем админа
    const admin = await getAdminByUsername(username);
    
    // Проверяем пароль
    const isPasswordValid = await bcrypt.compare(password, admin.password_hash);
    
    if (!isPasswordValid) {
      await ctx.reply('❌ Неверный пароль.\n\nПопробуйте ещё раз или /cancel для отмены:');
      return true;
    }
    
    // Привязываем Telegram ID к аккаунту админа
    await linkAdminToTelegram(username, telegramId);
    
    await ctx.reply(
      '✅ <b>Вы успешно авторизованы!</b>\n\nДобро пожаловать в админ-панель.',
      { parse_mode: 'HTML', ...adminMenuKeyboard() }
    );
    
    adminLoginStates.delete(telegramId);
    return true;
  }
  
  return false;
};

// Проверка, находится ли пользователь в процессе входа
export const isLoggingIn = (telegramId) => {
  return adminLoginStates.has(telegramId);
};

// Отмена входа
export const cancelAdminLogin = (telegramId) => {
  adminLoginStates.delete(telegramId);
};

// Главное меню админа (заглушка)
export const adminMainMenuHandler = async (ctx) => {
  const telegramId = ctx.from.id;
  const admin = await getAdminByTelegramId(telegramId);
  
  if (!admin) {
    await ctx.reply('❌ У вас нет прав администратора. Используйте /admin_login для входа.');
    return;
  }
  
  await ctx.reply(
    `<b>👨‍💼 Панель администратора</b>\n\nВы вошли как: <b>${admin.username}</b>\n\nВыберите действие:`,
    { parse_mode: 'HTML', ...adminMenuKeyboard() }
  );
};

// Выход из админ-панели
export const adminLogoutHandler = async (ctx) => {
  await ctx.reply('👋 Вы вышли из админ-панели.', Markup.removeKeyboard());
};