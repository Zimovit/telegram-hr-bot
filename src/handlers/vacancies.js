import { getActiveVacancies, getVacancyById } from '../database/queries.js';
import { vacanciesListKeyboard, vacancyDetailKeyboard, backToMenuKeyboard } from '../utils/keyboards.js';

export const vacanciesHandler = async (ctx) => {
  try {
    const vacancies = await getActiveVacancies();
    
    if (vacancies.length === 0) {
      await ctx.reply(
        'К сожалению, в данный момент нет активных вакансий. Попробуйте позже.',
        backToMenuKeyboard()
      );
      return;
    }
    
    await ctx.reply(
      `<b>💼 Актуальные вакансии:</b>\n\nВыберите интересующую вакансию:`,
      {
        parse_mode: 'HTML',
        ...vacanciesListKeyboard(vacancies)
      }
    );
    
  } catch (error) {
    console.error('Ошибка в vacanciesHandler:', error);
    await ctx.reply('Не удалось загрузить список вакансий. Попробуйте позже.');
  }
};

// Обработчик для показа деталей вакансии
export const vacancyDetailHandler = async (ctx) => {
  try {
    const vacancyId = parseInt(ctx.match[1]);
    const vacancy = await getVacancyById(vacancyId);
    
    if (!vacancy) {
      await ctx.answerCbQuery('Вакансия не найдена');
      return;
    }
    
    let message = `<b>${vacancy.title}</b>\n\n`;
    message += `<b>Описание:</b>\n${vacancy.description}\n\n`;
    
    if (vacancy.requirements) {
      message += `<b>Требования:</b>\n${vacancy.requirements}\n\n`;
    }
    
    if (vacancy.salary_range) {
      message += `<b>Зарплата:</b> ${vacancy.salary_range}\n\n`;
    }
    
    message += `<i>Дата публикации: ${new Date(vacancy.created_at).toLocaleDateString('ru-RU')}</i>`;
    
    await ctx.editMessageText(message, {
      parse_mode: 'HTML',
      ...vacancyDetailKeyboard(vacancyId)
    });
    
    await ctx.answerCbQuery();
    
  } catch (error) {
    console.error('Ошибка в vacancyDetailHandler:', error);
    await ctx.answerCbQuery('Произошла ошибка');
  }
};

// Обработчик возврата к списку вакансий
export const backToVacanciesHandler = async (ctx) => {
  await ctx.deleteMessage();
  await vacanciesHandler(ctx);
  await ctx.answerCbQuery();
};