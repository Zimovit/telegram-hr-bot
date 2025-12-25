import { getAdminByTelegramId } from '../database/queries.js';

// Проверка, является ли пользователь админом
export const isAdmin = async (ctx, next) => {
  const telegramId = ctx.from.id;
  const admin = await getAdminByTelegramId(telegramId);
  
  if (admin) {
    ctx.state.admin = admin;
    return next();
  } else {
    await ctx.reply('❌ У вас нет прав администратора.');
  }
};

// Middleware для проверки авторизации админа (используется в обработчиках)
export const requireAdmin = async (telegramId) => {
  const admin = await getAdminByTelegramId(telegramId);
  return admin !== null && admin !== undefined;
};