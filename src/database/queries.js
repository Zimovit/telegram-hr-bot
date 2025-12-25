import { query } from '../config/database.js';

// ============= USERS =============

export const createUser = async (telegramId, username, firstName, lastName) => {
  const sql = `
    INSERT INTO users (telegram_id, username, first_name, last_name)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (telegram_id) DO UPDATE
    SET username = $2, first_name = $3, last_name = $4
    RETURNING *
  `;
  const result = await query(sql, [telegramId, username, firstName, lastName]);
  return result.rows[0];
};

export const getUserByTelegramId = async (telegramId) => {
  const sql = 'SELECT * FROM users WHERE telegram_id = $1';
  const result = await query(sql, [telegramId]);
  return result.rows[0];
};

// ============= ADMINS =============

export const getAdminByUsername = async (username) => {
  const sql = 'SELECT * FROM admins WHERE username = $1 AND is_active = true';
  const result = await query(sql, [username]);
  return result.rows[0];
};

export const getAdminByTelegramId = async (telegramId) => {
  const sql = 'SELECT * FROM admins WHERE telegram_id = $1 AND is_active = true';
  const result = await query(sql, [telegramId]);
  return result.rows[0];
};

export const linkAdminToTelegram = async (username, telegramId) => {
  const sql = 'UPDATE admins SET telegram_id = $1 WHERE username = $2 RETURNING *';
  const result = await query(sql, [telegramId, username]);
  return result.rows[0];
};

// ============= VACANCIES =============

export const getActiveVacancies = async () => {
  const sql = 'SELECT * FROM vacancies WHERE is_active = true ORDER BY created_at DESC';
  const result = await query(sql);
  return result.rows;
};

export const getVacancyById = async (id) => {
  const sql = 'SELECT * FROM vacancies WHERE id = $1';
  const result = await query(sql, [id]);
  return result.rows[0];
};

export const createVacancy = async (title, description, requirements, salaryRange) => {
  const sql = `
    INSERT INTO vacancies (title, description, requirements, salary_range)
    VALUES ($1, $2, $3, $4)
    RETURNING *
  `;
  const result = await query(sql, [title, description, requirements, salaryRange]);
  return result.rows[0];
};

export const updateVacancyStatus = async (id, isActive) => {
  const sql = 'UPDATE vacancies SET is_active = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *';
  const result = await query(sql, [isActive, id]);
  return result.rows[0];
};

// ============= APPLICATIONS =============

export const createApplication = async (userId, vacancyId, fullName, phone, email, experience, education, additionalInfo) => {
  const sql = `
    INSERT INTO applications (user_id, vacancy_id, full_name, phone, email, experience, education, additional_info)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING *
  `;
  const result = await query(sql, [userId, vacancyId, fullName, phone, email, experience, education, additionalInfo]);
  return result.rows[0];
};

export const getApplicationsByUserId = async (userId) => {
  const sql = `
    SELECT a.*, v.title as vacancy_title 
    FROM applications a
    LEFT JOIN vacancies v ON a.vacancy_id = v.id
    WHERE a.user_id = $1
    ORDER BY a.created_at DESC
  `;
  const result = await query(sql, [userId]);
  return result.rows;
};

export const getAllApplications = async (status = null) => {
  let sql = `
    SELECT a.*, u.username, u.first_name, u.last_name, v.title as vacancy_title
    FROM applications a
    LEFT JOIN users u ON a.user_id = u.id
    LEFT JOIN vacancies v ON a.vacancy_id = v.id
  `;
  
  if (status) {
    sql += ' WHERE a.status = $1';
    const result = await query(sql, [status]);
    return result.rows;
  } else {
    sql += ' ORDER BY a.created_at DESC';
    const result = await query(sql);
    return result.rows;
  }
};

export const updateApplicationStatus = async (id, status) => {
  const sql = 'UPDATE applications SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *';
  const result = await query(sql, [status, id]);
  return result.rows[0];
};

// ============= TEST RESULTS =============

export const createTestResult = async (userId, testType, score, maxScore, answersJson, passed) => {
  const sql = `
    INSERT INTO test_results (user_id, test_type, score, max_score, answers_json, passed)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING *
  `;
  const result = await query(sql, [userId, testType, score, maxScore, answersJson, passed]);
  return result.rows[0];
};

export const getTestResultsByUserId = async (userId) => {
  const sql = 'SELECT * FROM test_results WHERE user_id = $1 ORDER BY created_at DESC';
  const result = await query(sql, [userId]);
  return result.rows;
};

export const getAllTestResults = async () => {
  const sql = `
    SELECT t.*, u.username, u.first_name, u.last_name
    FROM test_results t
    LEFT JOIN users u ON t.user_id = u.id
    ORDER BY t.created_at DESC
  `;
  const result = await query(sql);
  return result.rows;
};