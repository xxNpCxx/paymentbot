import analytics from './src/analytics.js';

console.log('🧪 Тест прямого вызова mixpanel.track с undefined...');

// Тест 1: Попытка прямого вызова через наш экземпляр
console.log('\n1. Попытка прямого вызова через analytics.mixpanel.track:');
try {
  analytics.mixpanel.track(undefined, { test: true });
  console.log('❌ Ошибка: вызов не был заблокирован');
} catch (error) {
  console.log('✅ Вызов заблокирован:', error.message);
}

// Тест 2: Попытка через null
console.log('\n2. Попытка с null:');
try {
  analytics.mixpanel.track(null, { test: true });
  console.log('❌ Ошибка: вызов не был заблокирован');
} catch (error) {
  console.log('✅ Вызов заблокирован:', error.message);
}

// Тест 3: Попытка с пустой строкой
console.log('\n3. Попытка с пустой строкой:');
try {
  analytics.mixpanel.track('', { test: true });
  console.log('❌ Ошибка: вызов не был заблокирован');
} catch (error) {
  console.log('✅ Вызов заблокирован:', error.message);
}

// Тест 4: Нормальный вызов
console.log('\n4. Нормальный вызов:');
try {
  analytics.mixpanel.track('test_direct_call', { test: true });
  console.log('✅ Нормальный вызов прошел');
} catch (error) {
  console.log('❌ Ошибка нормального вызова:', error.message);
}

console.log('\n�� Тест завершен'); 