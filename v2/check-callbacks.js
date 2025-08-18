#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Функция для извлечения callback_data из файлов
function extractCallbackData(content) {
  const callbackDataRegex = /callback_data:\s*['"`]([^'"`]+)['"`]/g;
  const callbacks = new Set();
  let match;
  
  while ((match = callbackDataRegex.exec(content)) !== null) {
    callbacks.add(match[1]);
  }
  
  return Array.from(callbacks);
}

// Функция для извлечения @Action обработчиков из файлов
function extractActionHandlers(content) {
  const actionRegex = /@Action\(['"`]([^'"`]+)['"`]\)/g;
  const regexActionRegex = /@Action\(\/\^([^$]+)\$\/\)/g;
  const actions = new Set();
  let match;
  
  // Обычные @Action('callback_data')
  while ((match = actionRegex.exec(content)) !== null) {
    actions.add(match[1]);
  }
  
  // Регулярные выражения @Action(/^pattern$/)
  while ((match = regexActionRegex.exec(content)) !== null) {
    // Добавляем базовый паттерн без regex
    const basePattern = match[1].replace(/\\d\+/g, '\\d+').replace(/\\w\+/g, '\\w+');
    actions.add(basePattern);
  }
  
  return Array.from(actions);
}

// Функция для рекурсивного поиска файлов
function findFiles(dir, ext) {
  const files = [];
  
  function walk(currentDir) {
    const items = fs.readdirSync(currentDir);
    
    for (const item of items) {
      const fullPath = path.join(currentDir, item);
      const stat = fs.statSync(fullPath);
      
      if (stat.isDirectory() && !item.startsWith('.') && item !== 'node_modules') {
        walk(fullPath);
      } else if (stat.isFile() && item.endsWith(ext)) {
        files.push(fullPath);
      }
    }
  }
  
  walk(dir);
  return files;
}

// Основная функция проверки
function checkCallbacks() {
  console.log('🔍 Проверка соответствия callback_data и @Action обработчиков...\n');
  
  const srcDir = path.join(__dirname, 'src');
  const tsFiles = findFiles(srcDir, '.ts');
  
  let allCallbacks = new Set();
  let allActions = new Set();
  
  // Собираем все callback_data и @Action
  for (const file of tsFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const callbacks = extractCallbackData(content);
    const actions = extractActionHandlers(content);
    
    callbacks.forEach(cb => allCallbacks.add(cb));
    actions.forEach(ac => allActions.add(ac));
  }
  
  // Находим callback_data без обработчиков
  const missingHandlers = Array.from(allCallbacks).filter(callback => {
    // Проверяем точное совпадение
    if (allActions.has(callback)) return false;
    
    // Пропускаем callback_data с переменными (${...})
    if (callback.includes('${')) return false;
    
    // Проверяем regex паттерны
    for (const action of allActions) {
      if (action.includes('\\d+') || action.includes('\\w+')) {
        const regex = new RegExp(action.replace(/\\d\+/g, '\\d+').replace(/\\w\+/g, '\\w+'));
        if (regex.test(callback)) return false;
      }
    }
    
    return true;
  });
  
  // Находим @Action без callback_data
  const unusedActions = Array.from(allActions).filter(action => {
    // Пропускаем regex паттерны
    if (action.includes('\\d+') || action.includes('\\w+')) return false;
    
    return !allCallbacks.has(action);
  });
  
  // Выводим результаты
  console.log(`📊 Статистика:`);
  console.log(`   • Всего callback_data: ${allCallbacks.size}`);
  console.log(`   • Всего @Action обработчиков: ${allActions.size}`);
  console.log(`   • Отсутствующих обработчиков: ${missingHandlers.length}`);
  console.log(`   • Неиспользуемых обработчиков: ${unusedActions.length}\n`);
  
  if (missingHandlers.length > 0) {
    console.log('❌ Callback_data БЕЗ обработчиков:');
    missingHandlers.forEach(callback => {
      console.log(`   • ${callback}`);
    });
    console.log('');
  }
  
  if (unusedActions.length > 0) {
    console.log('⚠️  @Action обработчики БЕЗ callback_data:');
    unusedActions.forEach(action => {
      console.log(`   • ${action}`);
    });
    console.log('');
  }
  
  if (missingHandlers.length === 0 && unusedActions.length === 0) {
    console.log('✅ Все callback_data имеют соответствующие обработчики!');
  } else {
    console.log('🔧 Рекомендации:');
    console.log('   1. Добавьте @Action обработчики для отсутствующих callback_data');
    console.log('   2. Удалите неиспользуемые @Action обработчики');
    console.log('   3. Проверьте правильность названий callback_data');
  }
}

// Запускаем проверку
checkCallbacks();
