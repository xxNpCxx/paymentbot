import axios from 'axios';
import { Telegraf } from 'telegraf';
import { BOT_TOKEN } from './config.js';

const MIXPANEL_API_SECRET = process.env.MIXPANEL_API_SECRET;
const CHANNEL = process.env.REPORT_CHANNEL; // пример: @your_channel
const MIXPANEL_PROJECT_ID = process.env.MIXPANEL_PROJECT_ID;

const bot = new Telegraf(BOT_TOKEN);

async function getNewUsersCount(date) {
  const from_date = date;
  const to_date = date;
  const url = `https://eu.mixpanel.com/api/2.0/segmentation`;
  const params = {
    event: 'new_user',
    from_date,
    to_date,
    project_id: MIXPANEL_PROJECT_ID,
    on: 'properties["distinct_id"]',
    
  };
  const auth = {
    username: 'tgreport.bfcd1a.mp-service-account',
    password: '4Ytk2UNI9lhivdVaWcEuwwj8pHPBOSzF'
  };
  const res = await axios.get(url, { params, auth });
  // В ответе будет структура с количеством событий
  // Нужно адаптировать под ваш формат отчёта
  const count = res.data.data?.values?.new_user
    ? Object.values(res.data.data.values.new_user).reduce((a, b) => a + b, 0)
    : 0;
  return count;
}

function getYesterdayDate() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

async function sendReport() {
  const date = getYesterdayDate();
  const count = await getNewUsersCount(date);
  const text = `👥 Новых пользователей за ${date}: ${count}`;
  await bot.telegram.sendMessage(CHANNEL, text);
  console.log('Отчёт отправлен:', text);
}

sendReport().catch(console.error); 