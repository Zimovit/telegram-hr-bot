import { Markup } from 'telegraf';
import { getAllApplications, updateApplicationStatus } from '../database/queries.js';
import { getAdminByTelegramId } from '../database/queries.js';

// Хранилище состояний просмотра анкет
const applicationStates = new Map();

// Главное меню раздела "Анкеты"
export const applicationsMenuHandler = async (ctx) => {
  const telegramId = ctx.from.id;
  const admin = await getAdminByTelegramId(telegramId);
  
  if (!admin) {
    await ctx.reply('❌ У вас нет прав администратора.');
    return;
  }
  
  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback('📋 Все анкеты', 'apps_all')],
    [Markup.button.callback('🆕 Новые', 'apps_pending'), Markup.button.callback('✅ Принятые', 'apps_accepted')],
    [Markup.button.callback('❌ Отклонённые', 'apps_rejected')]
  ]);
  
  await ctx.reply(
    '<b>📋 Управление анкетами</b>\n\nВыберите фильтр:',
    { parse_mode: 'HTML', ...keyboard }
  );
};

// Получение списка анкет с фильтром
export const getApplicationsListHandler = async (ctx) => {
  try {
    const filter = ctx.match[1]; // all, pending, accepted, rejected
    const telegramId = ctx.from.id;
    const admin = await getAdminByTelegramId(telegramId);
    
    if (!admin) {
      await ctx.answerCbQuery('❌ Нет прав доступа');
      return;
    }
    
    let applications;
    let title;
    
    if (filter === 'all') {
      applications = await getAllApplications();
      title = '📋 Все анкеты';
    } else {
      applications = await getAllApplications(filter);
      title = `📋 Анкеты: ${getStatusEmoji(filter)} ${getStatusName(filter)}`;
    }
    
    if (applications.length === 0) {
      await ctx.editMessageText(
        `${title}\n\n<i>Анкет не найдено.</i>`,
        { parse_mode: 'HTML' }
      );
      await ctx.answerCbQuery();
      return;
    }
    
    // Формируем список кнопок с анкетами
    const buttons = applications.slice(0, 10).map(app => [
      Markup.button.callback(
        `${app.full_name} - ${app.vacancy_title || 'Без вакансии'} ${getStatusEmoji(app.status)}`,
        `app_view_${app.id}`
      )
    ]);
    
    if (applications.length > 10) {
      buttons.push([Markup.button.callback('➡️ Показать ещё', `apps_more_${filter}_10`)]);
    }
    
    buttons.push([Markup.button.callback('🔙 Назад', 'apps_menu')]);
    
    await ctx.editMessageText(
      `${title}\n\n<i>Найдено анкет: ${applications.length}</i>\n\nВыберите анкету для просмотра:`,
      { parse_mode: 'HTML', ...Markup.inlineKeyboard(buttons) }
    );
    
    await ctx.answerCbQuery();
    
  } catch (error) {
    console.error('Ошибка в getApplicationsListHandler:', error);
    await ctx.answerCbQuery('Произошла ошибка');
  }
};

// Возврат в меню анкет
export const backToApplicationsMenuHandler = async (ctx) => {
  await applicationsMenuHandler(ctx);
  await ctx.answerCbQuery();
};

// Просмотр детальной информации об анкете
export const viewApplicationHandler = async (ctx) => {
  try {
    const appId = parseInt(ctx.match[1]);
    const telegramId = ctx.from.id;
    const admin = await getAdminByTelegramId(telegramId);
    
    if (!admin) {
      await ctx.answerCbQuery('❌ Нет прав доступа');
      return;
    }
    
    const applications = await getAllApplications();
    const app = applications.find(a => a.id === appId);
    
    if (!app) {
      await ctx.answerCbQuery('Анкета не найдена');
      return;
    }
    
    // Формируем детальную информацию
    let text = `<b>📋 Анкета #${app.id}</b>\n\n`;
    text += `<b>ФИО:</b> ${app.full_name}\n`;
    text += `<b>Телефон:</b> ${app.phone}\n`;
    text += `<b>Email:</b> ${app.email || 'не указан'}\n`;
    text += `<b>Вакансия:</b> ${app.vacancy_title || 'не указана'}\n\n`;
    text += `<b>Опыт работы:</b>\n${app.experience || 'не указан'}\n\n`;
    text += `<b>Образование:</b>\n${app.education || 'не указано'}\n\n`;
    
    if (app.additional_info) {
      text += `<b>Дополнительная информация:</b>\n${app.additional_info}\n\n`;
    }
    
    text += `<b>Статус:</b> ${getStatusEmoji(app.status)} ${getStatusName(app.status)}\n`;
    text += `<b>Дата подачи:</b> ${new Date(app.created_at).toLocaleString('ru-RU')}`;
    
    // Кнопки управления статусом
    const buttons = [];
    
    if (app.status !== 'accepted') {
      buttons.push([Markup.button.callback('✅ Принять', `app_status_${appId}_accepted`)]);
    }
    if (app.status !== 'rejected') {
      buttons.push([Markup.button.callback('❌ Отклонить', `app_status_${appId}_rejected`)]);
    }
    if (app.status !== 'pending') {
      buttons.push([Markup.button.callback('🔄 На рассмотрение', `app_status_${appId}_pending`)]);
    }
    
    buttons.push([Markup.button.callback('🔙 К списку', 'apps_all')]);
    
    await ctx.editMessageText(text, {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard(buttons)
    });
    
    await ctx.answerCbQuery();
    
  } catch (error) {
    console.error('Ошибка в viewApplicationHandler:', error);
    await ctx.answerCbQuery('Произошла ошибка');
  }
};

// Изменение статуса анкеты
export const changeApplicationStatusHandler = async (ctx) => {
  try {
    const appId = parseInt(ctx.match[1]);
    const newStatus = ctx.match[2];
    const telegramId = ctx.from.id;
    const admin = await getAdminByTelegramId(telegramId);
    
    if (!admin) {
      await ctx.answerCbQuery('❌ Нет прав доступа');
      return;
    }
    
    await updateApplicationStatus(appId, newStatus);
    
    await ctx.answerCbQuery(`✅ Статус изменён на: ${getStatusName(newStatus)}`);
    
    // Обновляем отображение анкеты
    await viewApplicationHandler(ctx);
    
  } catch (error) {
    console.error('Ошибка в changeApplicationStatusHandler:', error);
    await ctx.answerCbQuery('Произошла ошибка');
  }
};

// Вспомогательные функции
const getStatusEmoji = (status) => {
  const emojis = {
    pending: '🆕',
    accepted: '✅',
    rejected: '❌',
    reviewed: '👀'
  };
  return emojis[status] || '❓';
};

const getStatusName = (status) => {
  const names = {
    pending: 'На рассмотрении',
    accepted: 'Принято',
    rejected: 'Отклонено',
    reviewed: 'Просмотрено'
  };
  return names[status] || 'Неизвестно';
};