import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { Markup } from "telegraf";
import { getUserByTelegramId } from "../database/queries.js";
import { query } from "../config/database.js";
import { mainMenuKeyboard, removeKeyboard } from "../utils/keyboards.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Хранилище состояний тестирования
const testStates = new Map();

// Загрузка тестов из JSON файлов
const loadTests = () => {
  const testsDir = path.join(__dirname, "../tests");
  const tests = {};

  try {
    const files = fs.readdirSync(testsDir);

    files.forEach((file) => {
      if (file.endsWith(".json")) {
        const filePath = path.join(testsDir, file);
        const testData = JSON.parse(fs.readFileSync(filePath, "utf-8"));
        tests[testData.id] = testData;
      }
    });

    console.log(`Загружено тестов: ${Object.keys(tests).length}`);
    return tests;
  } catch (error) {
    console.error("Ошибка загрузки тестов:", error);
    return {};
  }
};

const TESTS = loadTests();

export const testingStartHandler = async (ctx) => {
  try {
    if (Object.keys(TESTS).length === 0) {
      await ctx.reply("К сожалению, тесты временно недоступны.");
      return;
    }

    const buttons = Object.values(TESTS).map((test) => [
      Markup.button.callback(test.name, `test_${test.id}`),
    ]);

    await ctx.reply(
      "<b>📊 Тестирование</b>\n\nВыберите тест, который хотите пройти:",
      {
        parse_mode: "HTML",
        ...Markup.inlineKeyboard(buttons),
      }
    );
  } catch (error) {
    console.error("Ошибка в testingStartHandler:", error);
    await ctx.reply("Произошла ошибка. Попробуйте позже.");
  }
};

// Начало конкретного теста
export const startTestHandler = async (ctx) => {
  try {
    const testId = ctx.match[1];
    const test = TESTS[testId];

    if (!test) {
      await ctx.answerCbQuery("Тест не найден");
      return;
    }

    const telegramId = ctx.from.id;

    testStates.set(telegramId, {
      testId,
      currentQuestion: 0,
      answers: [],
      totalPoints: 0,
      maxPoints: test.questions.reduce((sum, q) => sum + q.points, 0),
      selectedAnswers: [], // Для множественного выбора
    });

    await ctx.editMessageText(
      `<b>${test.name}</b>\n\n${test.description}\n\n<i>Начинаем тестирование...</i>`,
      { parse_mode: "HTML" }
    );

    // Небольшая задержка перед первым вопросом
    setTimeout(() => sendQuestion(ctx, telegramId, 0), 1000);
    await ctx.answerCbQuery();
  } catch (error) {
    console.error("Ошибка в startTestHandler:", error);
    await ctx.answerCbQuery("Произошла ошибка");
  }
};

// Отправка вопроса
const sendQuestion = async (ctx, telegramId, questionIndex) => {
  const state = testStates.get(telegramId);
  const test = TESTS[state.testId];
  const question = test.questions[questionIndex];

  let text = `<b>Вопрос ${questionIndex + 1}/${test.questions.length}</b>\n`;
  text += `<i>Баллов: ${question.points}</i>\n\n`;
  text += question.question;

  if (question.type === "multiple_choice") {
    // Проверяем, множественный ли выбор
    const isMultiple =
      Array.isArray(question.correct_answer) &&
      question.correct_answer.length > 1;

    if (isMultiple) {
      // Для множественного выбора показываем чекбоксы
      text +=
        '\n\n<i>💡 Выберите несколько вариантов, затем нажмите "Готово"</i>';

      // Сбрасываем выбранные ответы для нового вопроса
      state.selectedAnswers = [];

      const buttons = question.options.map((option, index) => {
        const isSelected = state.selectedAnswers.includes(index);
        const prefix = isSelected ? "✅ " : "☐ ";
        return [
          Markup.button.callback(
            prefix + option,
            `toggle_${state.testId}_${questionIndex}_${index}`
          ),
        ];
      });

      // Добавляем кнопку "Готово"
      buttons.push([
        Markup.button.callback(
          "✔️ Готово",
          `submit_mc_${state.testId}_${questionIndex}`
        ),
      ]);

      await ctx.reply(text, {
        parse_mode: "HTML",
        ...Markup.inlineKeyboard(buttons),
      });
    } else {
      // Для одиночного выбора - обычные кнопки
      const buttons = question.options.map((option, index) => [
        Markup.button.callback(
          option,
          `answer_mc_${state.testId}_${questionIndex}_${index}`
        ),
      ]);

      await ctx.reply(text, {
        parse_mode: "HTML",
        ...Markup.inlineKeyboard(buttons),
      });
    }
  } else if (question.type === "open") {
    await ctx.reply(text + "\n\n<i>Напишите ваш ответ текстом:</i>", {
      parse_mode: "HTML",
      ...removeKeyboard(),
    });
  }
};

// Переключение выбора ответа (для множественного выбора)
export const toggleAnswerHandler = async (ctx) => {
  try {
    const testId = ctx.match[1];
    const questionIndex = parseInt(ctx.match[2]);
    const answerIndex = parseInt(ctx.match[3]);
    const telegramId = ctx.from.id;
    const state = testStates.get(telegramId);

    if (!state) {
      await ctx.answerCbQuery("Ошибка: тест не найден");
      return;
    }

    const test = TESTS[testId];
    const question = test.questions[parseInt(questionIndex)];
    const index = parseInt(answerIndex);

    // Переключаем выбор
    const selectedIndex = state.selectedAnswers.indexOf(index);
    if (selectedIndex > -1) {
      state.selectedAnswers.splice(selectedIndex, 1);
    } else {
      state.selectedAnswers.push(index);
    }

    // Обновляем кнопки
    const buttons = question.options.map((option, idx) => {
      const isSelected = state.selectedAnswers.includes(idx);
      const prefix = isSelected ? "✅ " : "☐ ";
      return [
        Markup.button.callback(
          prefix + option,
          `toggle_${testId}_${questionIndex}_${idx}`
        ),
      ];
    });

    buttons.push([
      Markup.button.callback(
        "✔️ Готово",
        `submit_mc_${testId}_${questionIndex}`
      ),
    ]);

    let text = `<b>Вопрос ${parseInt(questionIndex) + 1}/${
      test.questions.length
    }</b>\n`;
    text += `<i>Баллов: ${question.points}</i>\n\n`;
    text += question.question;
    text +=
      '\n\n<i>💡 Выберите несколько вариантов, затем нажмите "Готово"</i>';

    await ctx.editMessageText(text, {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard(buttons),
    });

    await ctx.answerCbQuery();
  } catch (error) {
    console.error("Ошибка в toggleAnswerHandler:", error);
    await ctx.answerCbQuery("Произошла ошибка");
  }
};

// Подтверждение ответа на вопрос с множественным выбором
export const submitMultipleChoiceHandler = async (ctx) => {
  try {
    const testId = ctx.match[1];
    const questionIndex = parseInt(ctx.match[2]);
    const telegramId = ctx.from.id;
    const state = testStates.get(telegramId);

    if (!state) {
      await ctx.answerCbQuery("Ошибка: тест не найден");
      return;
    }

    const test = TESTS[testId];
    const question = test.questions[parseInt(questionIndex)];

    if (state.selectedAnswers.length === 0) {
      await ctx.answerCbQuery("⚠️ Выберите хотя бы один вариант", {
        show_alert: true,
      });
      return;
    }

    // Проверяем правильность ответа
    // Балл засчитывается если выбран хотя бы 1 правильный И нет неправильных
    const correctAnswers = question.correct_answer;
    const hasCorrect = state.selectedAnswers.some((ans) =>
      correctAnswers.includes(ans)
    );
    const hasIncorrect = state.selectedAnswers.some(
      (ans) => !correctAnswers.includes(ans)
    );

    const isCorrect = hasCorrect && !hasIncorrect;
    const pointsEarned = isCorrect ? question.points : 0;

    // Формируем строку с выбранными ответами
    const userAnswerText = state.selectedAnswers
      .map((idx) => question.options[idx])
      .join(", ");

    const correctAnswerText = correctAnswers
      .map((idx) => question.options[idx])
      .join(", ");

    // Сохраняем ответ
    state.answers.push({
      question_id: question.id,
      question_text: question.question,
      question_type: question.type,
      user_answer: userAnswerText,
      correct_answer: correctAnswerText,
      is_correct: isCorrect,
      points_earned: pointsEarned,
      max_points: question.points,
    });

    state.totalPoints += pointsEarned;
    state.currentQuestion++;

    await ctx.answerCbQuery(isCorrect ? "✅ Верно!" : "❌ Неверно");
    await ctx.deleteMessage();

    // Если есть ещё вопросы
    if (state.currentQuestion < test.questions.length) {
      await sendQuestion(ctx, telegramId, state.currentQuestion);
    } else {
      // Тест завершён
      await finishTest(ctx, telegramId);
    }
  } catch (error) {
    console.error("Ошибка в submitMultipleChoiceHandler:", error);
    await ctx.answerCbQuery("Произошла ошибка");
  }
};

// Обработка ответа на вопрос с одиночным выбором
export const answerMultipleChoiceHandler = async (ctx) => {
  try {
    const testId = ctx.match[1];
    const questionIndex = parseInt(ctx.match[2]);
    const answerIndex = parseInt(ctx.match[3]);
    const telegramId = ctx.from.id;
    const state = testStates.get(telegramId);

    if (!state) {
      await ctx.answerCbQuery("Ошибка: тест не найден");
      return;
    }

    const test = TESTS[testId];
    const question = test.questions[parseInt(questionIndex)];
    const userAnswerIndex = parseInt(answerIndex);

    // Для одиночного выбора correct_answer это массив с одним элементом
    const isCorrect = question.correct_answer.includes(userAnswerIndex);
    const pointsEarned = isCorrect ? question.points : 0;

    // Сохраняем ответ
    state.answers.push({
      question_id: question.id,
      question_text: question.question,
      question_type: question.type,
      user_answer: question.options[userAnswerIndex],
      correct_answer: question.options[question.correct_answer[0]],
      is_correct: isCorrect,
      points_earned: pointsEarned,
      max_points: question.points,
    });

    state.totalPoints += pointsEarned;
    state.currentQuestion++;

    await ctx.answerCbQuery(isCorrect ? "✅ Верно!" : "❌ Неверно");
    await ctx.deleteMessage();

    // Если есть ещё вопросы
    if (state.currentQuestion < test.questions.length) {
      await sendQuestion(ctx, telegramId, state.currentQuestion);
    } else {
      // Тест завершён
      await finishTest(ctx, telegramId);
    }
  } catch (error) {
    console.error("Ошибка в answerMultipleChoiceHandler:", error);
    await ctx.answerCbQuery("Произошла ошибка");
  }
};

// Обработка открытого ответа
export const answerOpenHandler = async (ctx, telegramId) => {
  try {
    const state = testStates.get(telegramId);

    if (!state) return false;

    const test = TESTS[state.testId];
    const question = test.questions[state.currentQuestion];

    if (question.type !== "open") return false;

    const userAnswer = ctx.message.text;

    // Сохраняем открытый ответ (баллы будет выставлять рекрутер вручную)
    state.answers.push({
      question_id: question.id,
      question_text: question.question,
      question_type: question.type,
      user_answer: userAnswer,
      correct_answer: null,
      is_correct: null, // Для открытых вопросов оценка вручную
      points_earned: 0, // Пока 0, рекрутер может изменить
      max_points: question.points,
    });

    state.currentQuestion++;

    await ctx.reply("✅ Ответ принят!");

    // Если есть ещё вопросы
    if (state.currentQuestion < test.questions.length) {
      await sendQuestion(ctx, telegramId, state.currentQuestion);
    } else {
      // Тест завершён
      await finishTest(ctx, telegramId);
    }

    return true;
  } catch (error) {
    console.error("Ошибка в answerOpenHandler:", error);
    await ctx.reply("Произошла ошибка при сохранении ответа.");
    return false;
  }
};

// Завершение теста
const finishTest = async (ctx, telegramId) => {
  try {
    const state = testStates.get(telegramId);
    const test = TESTS[state.testId];
    const percentage = Math.round((state.totalPoints / state.maxPoints) * 100);
    const passed = percentage >= test.passing_score;

    // Получаем пользователя
    const user = await getUserByTelegramId(telegramId);

    // Сохраняем основную запись результата теста
    const testResultQuery = `
      INSERT INTO test_results (user_id, test_id, test_type, score, max_score, passed)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id
    `;

    const result = await query(testResultQuery, [
      user.id,
      state.testId,
      test.name,
      state.totalPoints,
      state.maxPoints,
      passed,
    ]);

    const testResultId = result.rows[0].id;

    // Сохраняем детальные ответы
    for (const answer of state.answers) {
      const answerQuery = `
        INSERT INTO test_answers (
          test_result_id, question_id, question_text, question_type,
          user_answer, correct_answer, is_correct, points_earned, max_points
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `;

      await query(answerQuery, [
        testResultId,
        answer.question_id,
        answer.question_text,
        answer.question_type,
        answer.user_answer,
        answer.correct_answer,
        answer.is_correct,
        answer.points_earned,
        answer.max_points,
      ]);
    }

    // Формируем сообщение с результатом
    let resultMessage = `<b>✅ Тест завершён!</b>\n\n`;
    resultMessage += `<b>Тест:</b> ${test.name}\n`;
    resultMessage += `<b>Набрано баллов:</b> ${state.totalPoints}/${state.maxPoints} (${percentage}%)\n`;
    resultMessage += `<b>Проходной балл:</b> ${test.passing_score}%\n`;
    resultMessage += `<b>Статус:</b> ${
      passed ? "✅ Пройден" : "❌ Не пройден"
    }\n\n`;

    // Подсчитываем открытые вопросы
    const openQuestions = state.answers.filter(
      (a) => a.question_type === "open"
    ).length;
    if (openQuestions > 0) {
      resultMessage += `<i>⚠️ Тест содержит ${openQuestions} открыт${
        openQuestions === 1 ? "ый вопрос" : "ых вопроса"
      }, которые будут оценены рекрутером отдельно. Итоговый результат может измениться.</i>\n\n`;
    }

    if (passed) {
      resultMessage += "<i>Поздравляем! Вы успешно прошли тест.</i>";
    } else {
      resultMessage +=
        "<i>К сожалению, тест не пройден. Попробуйте ещё раз позже.</i>";
    }

    await ctx.reply(resultMessage, { parse_mode: "HTML" });
    await ctx.reply("Вы вернулись в главное меню:", mainMenuKeyboard());

    // Очищаем состояние
    testStates.delete(telegramId);
  } catch (error) {
    console.error("Ошибка в finishTest:", error);
    await ctx.reply("Произошла ошибка при сохранении результатов.");
  }
};

// Проверка, проходит ли пользователь тест
export const isTakingTest = (telegramId) => {
  return testStates.has(telegramId);
};
