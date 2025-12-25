import { Markup } from 'telegraf';
import { 
  getActiveVacancies, 
  getVacancyById, 
  updateVacancyStatus,
  createVacancy,
} from '../database/queries.js';
import { query } from '../config/database.js';
import { getAdminByTelegramId } from '../database/queries.js';

// Хранилище состояний добавления вакансий
const vacancyStates = new Map();

// Главное меню раздела "Вакансии"
export const vacanciesAdminMenuHandler = async (ctx) => {
  const telegramId = ctx.from.id;
  const admin = await getAdminByTelegramId(telegramId);
  
  if (!admin) {
    await ctx.reply('❌ У вас нет прав администратора.');
    return;
  }
  
  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback('📋 Все вакансии', 'vac_all')],
    [Markup.button.callback('✅ Активные', 'vac_active'), Markup.button.callback('❌ Неактивные', 'vac_inactive')],
    [Markup.button.callback('➕ Добавить вакансию', 'vac_add')]
  ]);
  
  await ctx.reply(
    '<b>💼 Управление вакансиями</b>\n\nВыберите действие:',
    { parse_mode: 'HTML', ...keyboard }
  );
};

// Получение списка вакансий с фильтром
export const getVacanciesListHandler = async (ctx) => {
  try {
    const filter = ctx.match[1]; // all, active, inactive
    const telegramId = ctx.from.id;
    const admin = await getAdminByTelegramId(telegramId);
    
    if (!admin) {
      await ctx.answerCbQuery('❌ Нет прав доступа');
      return;
    }
    
    let vacancies;
    let title;
    
    if (filter === 'all') {
      const result = await query('SELECT * FROM vacancies ORDER BY created_at DESC');
      vacancies = result.rows;
      title = '📋 Все вакансии';
    } else if (filter === 'active') {
      vacancies = await getActiveVacancies();
      title = '✅ Активные вакансии';
    } else if (filter === 'inactive') {
      const result = await query('SELECT * FROM vacancies WHERE is_active = false ORDER BY created_at DESC');
      vacancies = result.rows;
      title = '❌ Неактивные вакансии';
    }
    
    if (vacancies.length === 0) {
      await ctx.editMessageText(
        `${title}\n\n<i>Вакансий не найдено.</i>`,
        { parse_mode: 'HTML', ...Markup.inlineKeyboard([[Markup.button.callback('🔙 Назад', 'vac_menu')]]) }
      );
      await ctx.answerCbQuery();
      return;
    }
    
    // Формируем список кнопок с вакансиями
    const buttons = vacancies.map(vac => [
      Markup.button.callback(
        `${vac.is_active ? '✅' : '❌'} ${vac.title}`,
        `vac_view_${vac.id}`
      )
    ]);
    
    buttons.push([Markup.button.callback('🔙 Назад', 'vac_menu')]);
    
    await ctx.editMessageText(
      `${title}\n\n<i>Найдено вакансий: ${vacancies.length}</i>\n\nВыберите вакансию:`,
      { parse_mode: 'HTML', ...Markup.inlineKeyboard(buttons) }
    );
    
    await ctx.answerCbQuery();
    
  } catch (error) {
    console.error('Ошибка в getVacanciesListHandler:', error);
    await ctx.answerCbQuery('Произошла ошибка');
  }
};

// Возврат в меню вакансий
export const backToVacanciesMenuHandler = async (ctx) => {
  await vacanciesAdminMenuHandler(ctx);
  await ctx.answerCbQuery();
};

// Просмотр детальной информации о вакансии
export const viewVacancyAdminHandler = async (ctx) => {
  try {
    const vacId = parseInt(ctx.match[1]);
    const telegramId = ctx.from.id;
    const admin = await getAdminByTelegramId(telegramId);
    
    if (!admin) {
      await ctx.answerCbQuery('❌ Нет прав доступа');
      return;
    }
    
    const vacancy = await getVacancyById(vacId);
    
    if (!vacancy) {
      await ctx.answerCbQuery('Вакансия не найдена');
      return;
    }
    
    // Формируем детальную информацию
    let text = `<b>💼 Вакансия #${vacancy.id}</b>\n\n`;
    text += `<b>Название:</b> ${vacancy.title}\n\n`;
    text += `<b>Описание:</b>\n${vacancy.description}\n\n`;
    
    if (vacancy.requirements) {
      text += `<b>Требования:</b>\n${vacancy.requirements}\n\n`;
    }
    
    if (vacancy.salary_range) {
      text += `<b>Зарплата:</b> ${vacancy.salary_range}\n\n`;
    }
    
    text += `<b>Статус:</b> ${vacancy.is_active ? '✅ Активна' : '❌ Неактивна'}\n`;
    text += `<b>Создана:</b> ${new Date(vacancy.created_at).toLocaleString('ru-RU')}`;
    
    // Кнопки управления
    const buttons = [];
    
    if (vacancy.is_active) {
      buttons.push([Markup.button.callback('❌ Деактивировать', `vac_toggle_${vacId}`)]);
    } else {
      buttons.push([Markup.button.callback('✅ Активировать', `vac_toggle_${vacId}`)]);
    }
    
    buttons.push([Markup.button.callback('🔙 К списку', 'vac_all')]);
    
    await ctx.editMessageText(text, {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard(buttons)
    });
    
    await ctx.answerCbQuery();
    
  } catch (error) {
    console.error('Ошибка в viewVacancyAdminHandler:', error);
    await ctx.answerCbQuery('Произошла ошибка');
  }
};

// Переключение статуса вакансии
export const toggleVacancyStatusHandler = async (ctx) => {
  try {
    const vacId = parseInt(ctx.match[1]);
    const telegramId = ctx.from.id;
    const admin = await getAdminByTelegramId(telegramId);
    
    if (!admin) {
      await ctx.answerCbQuery('❌ Нет прав доступа');
      return;
    }
    
    const vacancy = await getVacancyById(vacId);
    const newStatus = !vacancy.is_active;
    
    await updateVacancyStatus(vacId, newStatus);
    
    await ctx.answerCbQuery(`✅ Вакансия ${newStatus ? 'активирована' : 'деактивирована'}`);
    
    // Обновляем отображение вакансии
    await viewVacancyAdminHandler(ctx);
    
  } catch (error) {
    console.error('Ошибка в toggleVacancyStatusHandler:', error);
    await ctx.answerCbQuery('Произошла ошибка');
  }
};

// Начало добавления новой вакансии
export const startAddVacancyHandler = async (ctx) => {
  try {
    const telegramId = ctx.from.id;
    const admin = await getAdminByTelegramId(telegramId);
    
    if (!admin) {
      await ctx.answerCbQuery('❌ Нет прав доступа');
      return;
    }
    
    vacancyStates.set(telegramId, {
      step: 'title'
    });
    
    await ctx.editMessageText(
      '<b>➕ Добавление новой вакансии</b>\n\nШаг 1/4\n\nВведите <b>название вакансии</b>:',
      { parse_mode: 'HTML' }
    );
    
    await ctx.answerCbQuery();
    
  } catch (error) {
    console.error('Ошибка в startAddVacancyHandler:', error);
    await ctx.answerCbQuery('Произошла ошибка');
  }
};

// Обработка текста при добавлении вакансии
export const addVacancyTextHandler = async (ctx) => {
  const telegramId = ctx.from.id;
  const state = vacancyStates.get(telegramId);
  
  if (!state) return false;
  
  const text = ctx.message.text.trim();
  
  if (state.step === 'title') {
    state.title = text;
    state.step = 'description';
    
    await ctx.reply(
      '<b>➕ Добавление новой вакансии</b>\n\nШаг 2/4\n\nВведите <b>описание вакансии</b>:',
      { parse_mode: 'HTML' }
    );
    return true;
    
  } else if (state.step === 'description') {
    state.description = text;
    state.step = 'requirements';
    
    await ctx.reply(
      '<b>➕ Добавление новой вакансии</b>\n\nШаг 3/4\n\nВведите <b>требования</b> (или отправьте "пропустить"):',
      { parse_mode: 'HTML' }
    );
    return true;
    
  } else if (state.step === 'requirements') {
    state.requirements = text.toLowerCase() === 'пропустить' ? null : text;
    state.step = 'salary';
    
    await ctx.reply(
      '<b>➕ Добавление новой вакансии</b>\n\nШаг 4/4\n\nВведите <b>диапазон зарплаты</b> (например: "50 000 - 80 000 руб" или "пропустить"):',
      { parse_mode: 'HTML' }
    );
    return true;
    
  } else if (state.step === 'salary') {
    state.salary = text.toLowerCase() === 'пропустить' ? null : text;
    
    // Сохраняем вакансию
    try {
      const vacancy = await createVacancy(
        state.title,
        state.description,
        state.requirements,
        state.salary
      );
      
      await ctx.reply(
        `✅ <b>Вакансия успешно создана!</b>\n\n<b>${vacancy.title}</b>\n\nВакансия автоматически активирована и доступна пользователям.`,
        { parse_mode: 'HTML' }
      );
      
      vacancyStates.delete(telegramId);
      
    } catch (error) {
      console.error('Ошибка создания вакансии:', error);
      await ctx.reply('❌ Произошла ошибка при создании вакансии.');
      vacancyStates.delete(telegramId);
    }
    
    return true;
  }
  
  return false;
};

// Проверка, добавляет ли пользователь вакансию
export const isAddingVacancy = (telegramId) => {
  return vacancyStates.has(telegramId);
};

// Отмена добавления вакансии
export const cancelAddVacancy = (telegramId) => {
  vacancyStates.delete(telegramId);
};