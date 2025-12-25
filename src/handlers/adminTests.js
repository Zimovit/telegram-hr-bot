import { Markup } from "telegraf";
import {
  getAllTestResults,
  getUserByTelegramId,
  getAdminByTelegramId,
} from "../database/queries.js";
import { query } from "../config/database.js";

// Хранилище состояний оценки открытых вопросов
const gradeStates = new Map();

// Главное меню раздела "Результаты тестов"
export const testsAdminMenuHandler = async (ctx) => {
  const telegramId = ctx.from.id;
  const admin = await getAdminByTelegramId(telegramId);

  if (!admin) {
    await ctx.reply("❌ У вас нет прав администратора.");
    return;
  }

  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback("📋 Все результаты", "tests_all")],
    [
      Markup.button.callback("✅ Пройдены", "tests_passed"),
      Markup.button.callback("❌ Не пройдены", "tests_failed"),
    ],
    [Markup.button.callback("⚠️ Требуют оценки", "tests_need_grading")],
  ]);

  await ctx.reply("<b>📊 Результаты тестирования</b>\n\nВыберите фильтр:", {
    parse_mode: "HTML",
    ...keyboard,
  });
};

// Получение списка результатов тестов с фильтром
export const getTestsListHandler = async (ctx) => {
  try {
    const filter = ctx.match[1]; // all, passed, failed, need_grading
    const telegramId = ctx.from.id;
    const admin = await getAdminByTelegramId(telegramId);

    if (!admin) {
      await ctx.answerCbQuery("❌ Нет прав доступа");
      return;
    }

    let testResults;
    let title;

    if (filter === "all") {
      testResults = await getAllTestResults();
      title = "📋 Все результаты тестов";
    } else if (filter === "passed") {
      const results = await getAllTestResults();
      testResults = results.filter((t) => t.passed === true);
      title = "✅ Пройденные тесты";
    } else if (filter === "failed") {
      const results = await getAllTestResults();
      testResults = results.filter((t) => t.passed === false);
      title = "❌ Не пройденные тесты";
    } else if (filter === "need_grading") {
      // Тесты с неоценёнными открытыми вопросами
      const result = await query(`
        SELECT DISTINCT tr.*, u.username, u.first_name, u.last_name
        FROM test_results tr
        LEFT JOIN users u ON tr.user_id = u.id
        WHERE tr.id IN (
          SELECT DISTINCT test_result_id 
          FROM test_answers 
          WHERE question_type = 'open' AND is_correct IS NULL
        )
        ORDER BY tr.created_at DESC
      `);
      testResults = result.rows;
      title = "⚠️ Требуют оценки";
    }

    if (testResults.length === 0) {
      await ctx.editMessageText(`${title}\n\n<i>Результатов не найдено.</i>`, {
        parse_mode: "HTML",
        ...Markup.inlineKeyboard([
          [Markup.button.callback("🔙 Назад", "tests_menu")],
        ]),
      });
      await ctx.answerCbQuery();
      return;
    }

    // Формируем список кнопок с результатами
    const buttons = testResults.slice(0, 10).map((test) => {
      const userName = test.first_name || test.username || "Пользователь";
      const status = test.passed ? "✅" : "❌";
      return [
        Markup.button.callback(
          `${status} ${userName} - ${test.test_type} (${test.score}/${test.max_score})`,
          `test_view_${test.id}`
        ),
      ];
    });

    if (testResults.length > 10) {
      buttons.push([
        Markup.button.callback("➡️ Показать ещё", `tests_more_${filter}_10`),
      ]);
    }

    buttons.push([Markup.button.callback("🔙 Назад", "tests_menu")]);

    await ctx.editMessageText(
      `${title}\n\n<i>Найдено результатов: ${testResults.length}</i>\n\nВыберите результат для просмотра:`,
      { parse_mode: "HTML", ...Markup.inlineKeyboard(buttons) }
    );

    await ctx.answerCbQuery();
  } catch (error) {
    console.error("Ошибка в getTestsListHandler:", error);
    await ctx.answerCbQuery("Произошла ошибка");
  }
};

// Возврат в меню тестов
export const backToTestsMenuHandler = async (ctx) => {
  await testsAdminMenuHandler(ctx);
  await ctx.answerCbQuery();
};

// Просмотр детального результата теста
export const viewTestResultHandler = async (ctx) => {
  try {
    const testResultId = parseInt(ctx.match[1]);
    const telegramId = ctx.from.id;
    const admin = await getAdminByTelegramId(telegramId);

    if (!admin) {
      await ctx.answerCbQuery("❌ Нет прав доступа");
      return;
    }

    // Получаем результат теста
    const testResultQuery = await query(
      `
      SELECT tr.*, u.username, u.first_name, u.last_name
      FROM test_results tr
      LEFT JOIN users u ON tr.user_id = u.id
      WHERE tr.id = $1
    `,
      [testResultId]
    );

    const testResult = testResultQuery.rows[0];

    if (!testResult) {
      console.log("Тест не найден в БД!");
      await ctx.answerCbQuery("Результат не найден");
      return;
    }

    // Получаем детальные ответы
    const answersResult = await query(
      `
      SELECT * FROM test_answers 
      WHERE test_result_id = $1 
      ORDER BY id
    `,
      [testResultId]
    );

    const answers = answersResult.rows;

    // Формируем сообщение
    const userName =
      testResult.first_name || testResult.username || "Пользователь";
    const percentage = Math.round(
      (testResult.score / testResult.max_score) * 100
    );

    let text = `<b>📊 Результат теста #${testResult.id}</b>\n\n`;
    text += `<b>Пользователь:</b> ${userName}\n`;
    text += `<b>Тест:</b> ${testResult.test_type}\n`;
    text += `<b>Баллы:</b> ${testResult.score}/${testResult.max_score} (${percentage}%)\n`;
    text += `<b>Статус:</b> ${
      testResult.passed ? "✅ Пройден" : "❌ Не пройден"
    }\n`;
    text += `<b>Дата:</b> ${new Date(testResult.created_at).toLocaleString(
      "ru-RU"
    )}\n\n`;
    text += `━━━━━━━━━━━━━━━━━\n\n`;

    // Добавляем ответы
    let hasUngradedOpen = false;
    answers.forEach((answer, index) => {
      text += `<b>Вопрос ${index + 1}:</b> ${answer.question_text}\n`;
      text += `<b>Ответ:</b> ${answer.user_answer}\n`;

      if (answer.question_type === "open") {
        if (answer.is_correct === null) {
          text += `<b>⚠️ Не оценён</b> (макс: ${answer.max_points} б.)\n`;
          hasUngradedOpen = true;
        } else {
          text += `<b>Баллы:</b> ${answer.points_earned}/${answer.max_points}\n`;
        }
      } else {
        const status = answer.is_correct ? "✅ Верно" : "❌ Неверно";
        text += `<b>${status}</b> (${answer.points_earned}/${answer.max_points} б.)\n`;
        if (!answer.is_correct) {
          text += `<i>Правильный ответ: ${answer.correct_answer}</i>\n`;
        }
      }

      text += `\n`;
    });

    // Кнопки управления
    const buttons = [];

    if (hasUngradedOpen) {
      buttons.push([
        Markup.button.callback(
          "✏️ Оценить открытые вопросы",
          `test_grade_${testResultId}`
        ),
      ]);
    }

    buttons.push([Markup.button.callback("🔙 К списку", "tests_all")]);

    await ctx.editMessageText(text, {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard(buttons),
    });

    await ctx.answerCbQuery();
  } catch (error) {
    console.error("Ошибка в viewTestResultHandler:", error);
    await ctx.answerCbQuery("Произошла ошибка");
  }
};

// Начало оценки открытых вопросов
export const startGradingHandler = async (ctx) => {
  try {
    const testResultId = parseInt(ctx.match[1]);
    const telegramId = ctx.from.id;
    const admin = await getAdminByTelegramId(telegramId);

    if (!admin) {
      await ctx.answerCbQuery("❌ Нет прав доступа");
      return;
    }

    // Получаем неоценённые открытые вопросы
    const answersResult = await query(
      `
      SELECT * FROM test_answers 
      WHERE test_result_id = $1 
      AND question_type = 'open' 
      AND is_correct IS NULL
      ORDER BY id
    `,
      [testResultId]
    );

    const ungradedAnswers = answersResult.rows;

    if (ungradedAnswers.length === 0) {
      await ctx.answerCbQuery("Все вопросы уже оценены");
      return;
    }

    gradeStates.set(telegramId, {
      testResultId,
      answers: ungradedAnswers,
      currentIndex: 0,
      grades: [],
    });

    await ctx.answerCbQuery();
    await sendGradingQuestion(ctx, telegramId);
  } catch (error) {
    console.error("Ошибка в startGradingHandler:", error);
    await ctx.answerCbQuery("Произошла ошибка");
  }
};

// Отправка вопроса для оценки
const sendGradingQuestion = async (ctx, telegramId) => {
  const state = gradeStates.get(telegramId);
  const answer = state.answers[state.currentIndex];

  let text = `<b>✏️ Оценка открытых вопросов</b>\n\n`;
  text += `Вопрос ${state.currentIndex + 1}/${state.answers.length}\n\n`;
  text += `<b>Вопрос:</b> ${answer.question_text}\n\n`;
  text += `<b>Ответ пользователя:</b>\n${answer.user_answer}\n\n`;
  text += `<b>Максимум баллов:</b> ${answer.max_points}\n\n`;
  text += `Введите количество баллов (0-${answer.max_points}):`;

  await ctx.reply(text, { parse_mode: "HTML" });
};

// Обработка оценки
export const gradingTextHandler = async (ctx) => {
  const telegramId = ctx.from.id;
  const state = gradeStates.get(telegramId);

  if (!state) return false;

  const text = ctx.message.text.trim();
  const points = parseInt(text);
  const answer = state.answers[state.currentIndex];

  if (isNaN(points) || points < 0 || points > answer.max_points) {
    await ctx.reply(
      `❌ Неверное значение. Введите число от 0 до ${answer.max_points}:`
    );
    return true;
  }

  // Сохраняем оценку
  state.grades.push({
    answerId: answer.id,
    points: points,
  });

  state.currentIndex++;

  // Если есть ещё вопросы
  if (state.currentIndex < state.answers.length) {
    await sendGradingQuestion(ctx, telegramId);
    return true;
  }

  // Все вопросы оценены - сохраняем в БД
  try {
    let totalAdded = 0;

    for (const grade of state.grades) {
      await query(
        `
        UPDATE test_answers 
        SET points_earned = $1, is_correct = true
        WHERE id = $2
      `,
        [grade.points, grade.answerId]
      );

      totalAdded += grade.points;
    }

    // Обновляем общий результат теста
    await query(
      `
      UPDATE test_results 
      SET score = score + $1
      WHERE id = $2
    `,
      [totalAdded, state.testResultId]
    );

    // Проверяем, прошёл ли тест после пересчёта
    const testResult = await query(
      `
      SELECT score, max_score FROM test_results WHERE id = $1
    `,
      [state.testResultId]
    );

    const { score, max_score } = testResult.rows[0];
    const percentage = Math.round((score / max_score) * 100);

    // Здесь нужно знать passing_score теста - пока ставим 70%
    const passed = percentage >= 70;

    await query(
      `
      UPDATE test_results 
      SET passed = $1
      WHERE id = $2
    `,
      [passed, state.testResultId]
    );

    await ctx.reply(
      `✅ <b>Оценка завершена!</b>\n\nДобавлено баллов: ${totalAdded}\n\nИтоговый результат: ${score}/${max_score} (${percentage}%)\nСтатус: ${
        passed ? "✅ Пройден" : "❌ Не пройден"
      }`,
      { parse_mode: "HTML" }
    );

    gradeStates.delete(telegramId);
  } catch (error) {
    console.error("Ошибка сохранения оценок:", error);
    await ctx.reply("❌ Произошла ошибка при сохранении оценок.");
    gradeStates.delete(telegramId);
  }

  return true;
};

// Проверка, оценивает ли админ тест
export const isGrading = (telegramId) => {
  return gradeStates.has(telegramId);
};

// Отмена оценки
export const cancelGrading = (telegramId) => {
  gradeStates.delete(telegramId);
};
