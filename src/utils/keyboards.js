import { Markup } from 'telegraf';

// Главное меню для обычных пользователей
export const mainMenuKeyboard = () => {
  return Markup.keyboard([
    ['📋 О компании', '💼 Актуальные вакансии'],
    ['📝 Заполнить анкету', '📊 Пройти тестирование'],
    ['📞 Связаться с HR']
  ])
  .resize()
  .persistent();
};

// Главное меню для админов
export const adminMenuKeyboard = () => {
  return Markup.keyboard([
    ['📋 Все анкеты', '💼 Управление вакансиями'],
    ['📊 Результаты тестов', '👥 Статистика'],
    ['🔙 Вернуться в главное меню']
  ])
  .resize()
  .persistent();
};

// Клавиатура для возврата в главное меню
export const backToMenuKeyboard = () => {
  return Markup.keyboard([
    ['🏠 Главное меню']
  ])
  .resize();
};

// Inline-клавиатура для списка вакансий
export const vacanciesListKeyboard = (vacancies) => {
  const buttons = vacancies.map(vacancy => [
    Markup.button.callback(vacancy.title, `vacancy_${vacancy.id}`)
  ]);
  
  return Markup.inlineKeyboard(buttons);
};

// Inline-клавиатура для конкретной вакансии
export const vacancyDetailKeyboard = (vacancyId) => {
  return Markup.inlineKeyboard([
    [Markup.button.callback('📝 Откликнуться', `apply_${vacancyId}`)],
    [Markup.button.callback('◀️ К списку вакансий', 'vacancies_list')]
  ]);
};

// Inline-клавиатура для админ-панели анкет
export const applicationActionsKeyboard = (applicationId) => {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('✅ Принять', `app_accept_${applicationId}`),
      Markup.button.callback('❌ Отклонить', `app_reject_${applicationId}`)
    ],
    [Markup.button.callback('👁 Рассмотрено', `app_review_${applicationId}`)]
  ]);
};

// Inline-клавиатура для выбора типа теста
export const testTypesKeyboard = () => {
  return Markup.inlineKeyboard([
    [Markup.button.callback('🧠 Логический тест', 'test_logic')],
    [Markup.button.callback('💻 Технический тест', 'test_technical')],
    [Markup.button.callback('🗣 Тест на коммуникацию', 'test_communication')]
  ]);
};

// Клавиатура подтверждения (да/нет)
export const confirmKeyboard = (confirmCallback, cancelCallback) => {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('✅ Да', confirmCallback),
      Markup.button.callback('❌ Нет', cancelCallback)
    ]
  ]);
};

// Удаление клавиатуры
export const removeKeyboard = () => {
  return Markup.removeKeyboard();
};