import { getUserByTelegramId, createApplication, getActiveVacancies } from '../database/queries.js';
import { mainMenuKeyboard, vacanciesListKeyboard, confirmKeyboard } from '../utils/keyboards.js';

// Хранилище состояний пользователей (в продакшене лучше использовать Redis)
const userStates = new Map();

// Состояния процесса заполнения анкеты
const STATES = {
  WAITING_VACANCY: 'waiting_vacancy',
  WAITING_FULL_NAME: 'waiting_full_name',
  WAITING_PHONE: 'waiting_phone',
  WAITING_EMAIL: 'waiting_email',
  WAITING_EXPERIENCE: 'waiting_experience',
  WAITING_EDUCATION: 'waiting_education',
  WAITING_ADDITIONAL: 'waiting_additional',
  CONFIRM: 'confirm'
};

export const applicationStartHandler = async (ctx) => {
  try {
    const vacancies = await getActiveVacancies();
    
    if (vacancies.length === 0) {
      await ctx.reply('К сожалению, сейчас нет активных вакансий.');
      return;
    }
    
    const telegramId = ctx.from.id;
    
    // Инициализируем состояние пользователя
    userStates.set(telegramId, {
      state: STATES.WAITING_VACANCY,
      data: {}
    });
    
    await ctx.reply(
      '<b>📝 Заполнение анкеты</b>\n\nВыберите вакансию, на которую хотите откликнуться:',
      {
        parse_mode: 'HTML',
        ...vacanciesListKeyboard(vacancies)
      }
    );
    
  } catch (error) {
    console.error('Ошибка в applicationStartHandler:', error);
    await ctx.reply('Произошла ошибка. Попробуйте позже.');
  }
};

// Обработчик выбора вакансии для отклика
export const applyForVacancyHandler = async (ctx) => {
  try {
    const vacancyId = parseInt(ctx.match[1]);
    const telegramId = ctx.from.id;
    
    userStates.set(telegramId, {
      state: STATES.WAITING_FULL_NAME,
      data: { vacancyId }
    });
    
    await ctx.editMessageText(
      '<b>Шаг 1/6: ФИО</b>\n\nВведите ваше полное имя:',
      { parse_mode: 'HTML' }
    );
    
    await ctx.answerCbQuery();
    
  } catch (error) {
    console.error('Ошибка в applyForVacancyHandler:', error);
    await ctx.answerCbQuery('Произошла ошибка');
  }
};

// Обработчик текстовых сообщений в процессе заполнения анкеты
export const applicationTextHandler = async (ctx) => {
  const telegramId = ctx.from.id;
  const userState = userStates.get(telegramId);
  
  if (!userState) return;
  
  const text = ctx.message.text;
  
  try {
    switch (userState.state) {
      case STATES.WAITING_FULL_NAME:
        if (text.length < 3) {
          await ctx.reply('Пожалуйста, введите корректное ФИО (минимум 3 символа).');
          return;
        }
        userState.data.fullName = text;
        userState.state = STATES.WAITING_PHONE;
        await ctx.reply('<b>Шаг 2/6: Телефон</b>\n\nВведите ваш номер телефона:', { parse_mode: 'HTML' });
        break;
        
      case STATES.WAITING_PHONE:
        if (!/^[\d\s\+\-\(\)]{10,}$/.test(text)) {
          await ctx.reply('Пожалуйста, введите корректный номер телефона.');
          return;
        }
        userState.data.phone = text;
        userState.state = STATES.WAITING_EMAIL;
        await ctx.reply('<b>Шаг 3/6: Email</b>\n\nВведите ваш email (или напишите "нет", чтобы пропустить):', { parse_mode: 'HTML' });
        break;
        
      case STATES.WAITING_EMAIL:
        if (text.toLowerCase() !== 'нет') {
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
            await ctx.reply('Пожалуйста, введите корректный email или напишите "нет".');
            return;
          }
          userState.data.email = text;
        } else {
          userState.data.email = null;
        }
        userState.state = STATES.WAITING_EXPERIENCE;
        await ctx.reply('<b>Шаг 4/6: Опыт работы</b>\n\nОпишите ваш опыт работы:', { parse_mode: 'HTML' });
        break;
        
      case STATES.WAITING_EXPERIENCE:
        userState.data.experience = text;
        userState.state = STATES.WAITING_EDUCATION;
        await ctx.reply('<b>Шаг 5/6: Образование</b>\n\nУкажите ваше образование:', { parse_mode: 'HTML' });
        break;
        
      case STATES.WAITING_EDUCATION:
        userState.data.education = text;
        userState.state = STATES.WAITING_ADDITIONAL;
        await ctx.reply('<b>Шаг 6/6: Дополнительная информация</b>\n\nРасскажите о себе что-нибудь ещё (или напишите "нет", чтобы пропустить):', { parse_mode: 'HTML' });
        break;
        
      case STATES.WAITING_ADDITIONAL:
        if (text.toLowerCase() !== 'нет') {
          userState.data.additionalInfo = text;
        } else {
          userState.data.additionalInfo = null;
        }
        userState.state = STATES.CONFIRM;
        
        // Показываем сводку для подтверждения
        const summary = `
<b>📋 Проверьте введённые данные:</b>

<b>ФИО:</b> ${userState.data.fullName}
<b>Телефон:</b> ${userState.data.phone}
<b>Email:</b> ${userState.data.email || 'не указан'}
<b>Опыт работы:</b> ${userState.data.experience}
<b>Образование:</b> ${userState.data.education}
<b>Доп. информация:</b> ${userState.data.additionalInfo || 'не указана'}

Всё верно?
        `.trim();
        
        await ctx.reply(summary, {
          parse_mode: 'HTML',
          ...confirmKeyboard('confirm_application', 'cancel_application')
        });
        break;
    }
    
    userStates.set(telegramId, userState);
    
  } catch (error) {
    console.error('Ошибка в applicationTextHandler:', error);
    await ctx.reply('Произошла ошибка. Попробуйте позже.');
  }
};

// Подтверждение отправки анкеты
export const confirmApplicationHandler = async (ctx) => {
  try {
    const telegramId = ctx.from.id;
    const userState = userStates.get(telegramId);
    
    if (!userState || userState.state !== STATES.CONFIRM) {
      await ctx.answerCbQuery('Ошибка: данные не найдены');
      return;
    }
    
    const user = await getUserByTelegramId(telegramId);
    const { vacancyId, fullName, phone, email, experience, education, additionalInfo } = userState.data;
    
    // Сохраняем анкету в БД
    await createApplication(
      user.id,
      vacancyId,
      fullName,
      phone,
      email,
      experience,
      education,
      additionalInfo
    );
    
    // Очищаем состояние
    userStates.delete(telegramId);
    
    await ctx.editMessageText(
      '✅ <b>Анкета успешно отправлена!</b>\n\nМы свяжемся с вами в ближайшее время.',
      { parse_mode: 'HTML' }
    );
    
    await ctx.reply('Вы вернулись в главное меню:', mainMenuKeyboard());
    await ctx.answerCbQuery();
    
  } catch (error) {
    console.error('Ошибка в confirmApplicationHandler:', error);
    await ctx.answerCbQuery('Произошла ошибка');
  }
};

// Отмена заполнения анкеты
export const cancelApplicationHandler = async (ctx) => {
  try {
    const telegramId = ctx.from.id;
    userStates.delete(telegramId);
    
    await ctx.editMessageText('❌ Заполнение анкеты отменено.');
    await ctx.reply('Вы вернулись в главное меню:', mainMenuKeyboard());
    await ctx.answerCbQuery();
    
  } catch (error) {
    console.error('Ошибка в cancelApplicationHandler:', error);
    await ctx.answerCbQuery('Произошла ошибка');
  }
};

// Проверка, находится ли пользователь в процессе заполнения анкеты
export const isFillingApplication = (telegramId) => {
  return userStates.has(telegramId);
};