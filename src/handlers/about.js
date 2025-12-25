import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { backToMenuKeyboard } from '../utils/keyboards.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const aboutHandler = async (ctx) => {
  try {
    // Читаем содержимое файла about.txt
    const aboutPath = path.join(__dirname, '../content/about.txt');
    const aboutText = fs.readFileSync(aboutPath, 'utf-8');
    
    await ctx.reply(aboutText, {
      parse_mode: 'HTML',
      ...backToMenuKeyboard()
    });
    
  } catch (error) {
    console.error('Ошибка в aboutHandler:', error);
    await ctx.reply('Не удалось загрузить информацию о компании. Попробуйте позже.');
  }
};