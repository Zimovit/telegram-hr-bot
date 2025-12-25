import { backToMenuKeyboard } from '../utils/keyboards.js';

export const contactHandler = async (ctx) => {
  //Текст прямо в обработчике, потом сделаем отдельный текстовый файл и присоседим его к about.txt. Ща лень
    try {
    const contactMessage = `
<b>📞 Контакты отдела кадров</b>

<b>HR-менеджер:</b> Анна Иванова
<b>Телефон:</b> +7 (999) 123-45-67
<b>Email:</b> hr@company.ru

<b>Telegram:</b> @hr_manager

<b>Часы работы:</b>
Пн-Пт: 9:00 - 18:00
Сб-Вс: Выходной

<i>Мы всегда рады ответить на ваши вопросы!</i>
    `.trim();
    
    await ctx.reply(contactMessage, {
      parse_mode: 'HTML',
      ...backToMenuKeyboard()
    });
    
  } catch (error) {
    console.error('Ошибка в contactHandler:', error);
    await ctx.reply('Не удалось загрузить контактную информацию. Попробуйте позже.');
  }
};