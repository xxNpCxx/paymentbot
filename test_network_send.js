import mixpanel from 'mixpanel';
import https from 'https';

console.log('🌐 Тестируем сетевую отправку данных...');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';

// Функция для проверки доступности Mixpanel API
function checkMixpanelAPI() {
  return new Promise((resolve) => {
    const req = https.request({
      hostname: 'api.mixpanel.com',
      port: 443,
      path: '/track',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      }
    }, (res) => {
      console.log(`📡 Статус ответа Mixpanel API: ${res.statusCode}`);
      resolve(res.statusCode === 200);
    });

    req.on('error', (error) => {
      console.error('❌ Ошибка подключения к Mixpanel API:', error.message);
      resolve(false);
    });

    // Отправляем тестовые данные
    const testData = {
      event: 'api_test',
      properties: {
        token: TOKEN,
        distinct_id: 'test_user_api',
        test_id: 'api_connection_test',
        timestamp: new Date().toISOString()
      }
    };

    req.write(JSON.stringify(testData));
    req.end();
  });
}

// Основной тест
async function runNetworkTest() {
  console.log('🔍 Проверяем доступность Mixpanel API...');
  const apiAvailable = await checkMixpanelAPI();
  
  if (apiAvailable) {
    console.log('✅ Mixpanel API доступен');
  } else {
    console.log('❌ Mixpanel API недоступен');
  }

  console.log('\n🧪 Отправляем события через SDK...');
  
  const instance = mixpanel.init(TOKEN);
  
  // Отправляем несколько событий
  const events = [
    'network_test_1',
    'network_test_2', 
    'network_test_3',
    'network_test_4',
    'network_test_5'
  ];

  for (let i = 0; i < events.length; i++) {
    const eventName = events[i];
    try {
      instance.track(eventName, {
        distinct_id: 'test_user_network',
        test_id: `network_test_${i + 1}`,
        message: `Сетевое тестирование ${i + 1}`,
        timestamp: new Date().toISOString(),
        api_available: apiAvailable
      });
      console.log(`✅ ${eventName} отправлено`);
    } catch (error) {
      console.error(`❌ Ошибка отправки ${eventName}:`, error);
    }
  }

  console.log('\n⏳ Ждем 10 секунд для обработки...');
  await new Promise(resolve => setTimeout(resolve, 10000));

  console.log('\n📊 Проверьте в Mixpanel события:');
  events.forEach(event => console.log(`   - ${event}`));
  
  console.log('\n🔍 JQL запрос для проверки:');
  console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event && e.event.startsWith('network_test'))
  .groupBy(['event'], function(events) {
    return {
      count: events.length,
      sample: events.slice(0, 2).map(e => ({
        event: e.event,
        distinct_id: e.distinct_id,
        properties: e.properties,
        time: e.time
      }))
    };
  });
}
  `);

  console.log('\n💡 Если события не приходят:');
  console.log('   1. Проверьте интернет-соединение');
  console.log('   2. Проверьте настройки файрвола');
  console.log('   3. Проверьте правильность проекта в Mixpanel');
  console.log('   4. Создайте новый проект для тестирования');
}

runNetworkTest().catch(console.error); 