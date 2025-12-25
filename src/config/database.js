import pg from 'pg';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { Pool } = pg;

// Создание пула соединений
const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  max: 20, // Максимальное количество клиентов в пуле
  idleTimeoutMillis: 30000, // Время простоя перед закрытием соединения
  connectionTimeoutMillis: 2000, // Время ожидания подключения
});

// Обработка ошибок пула
pool.on('error', (err) => {
  console.error('Неожиданная ошибка клиента БД', err);
  process.exit(-1);
});

// Инициализация базы данных из init.sql
export const initDatabase = async () => {
  const client = await pool.connect();
  try {
    // Предоставляем права на схему public текущему пользователю
    const currentUser = process.env.DB_USER;
    await client.query(`GRANT ALL ON SCHEMA public TO ${currentUser}`);
    await client.query(`GRANT ALL ON ALL TABLES IN SCHEMA public TO ${currentUser}`);
    await client.query(`GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO ${currentUser}`);
    
    const initSqlPath = path.join(__dirname, '../database/init.sql');
    const initSql = fs.readFileSync(initSqlPath, 'utf-8');
    
    await client.query(initSql);
    console.log('✅ База данных инициализирована');
    return true;
  } catch (err) {
    console.error('❌ Ошибка инициализации базы данных:', err.message);
    return false;
  } finally {
    client.release();
  }
};

// Тестирование подключения
export const testConnection = async () => {
  try {
    const client = await pool.connect();
    console.log('✅ Подключение к базе данных установлено');
    const result = await client.query('SELECT NOW()');
    console.log('Время сервера БД:', result.rows[0].now);
    client.release();
    return true;
  } catch (err) {
    console.error('❌ Ошибка подключения к базе данных:', err.message);
    return false;
  }
};

// Функция для выполнения запросов
export const query = async (text, params) => {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    console.log('Выполнен запрос:', { text, duration, rows: result.rowCount });
    return result;
  } catch (err) {
    console.error('Ошибка выполнения запроса:', err.message);
    throw err;
  }
};

// Функция для получения клиента (для транзакций)
export const getClient = async () => {
  const client = await pool.connect();
  const query = client.query.bind(client);
  const release = client.release.bind(client);
  
  // Переопределяем release для логирования
  client.release = () => {
    client.release = release;
    return release();
  };
  
  return client;
};

// Graceful shutdown
export const closePool = async () => {
  await pool.end();
  console.log('🔌 Пул соединений закрыт');
};

export default pool;