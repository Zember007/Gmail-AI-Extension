// Content script для Gmail AI Leads Collector
// Этот скрипт выполняется на страницах Gmail

console.log('Gmail AI Leads Collector: Content script загружен');

// Функция для извлечения информации о письмах
function extractEmailData() {
  // В реальной версии здесь будет логика для извлечения данных из DOM Gmail
  // Пока возвращаем заглушку
  return {
    emails: [],
    timestamp: Date.now()
  };
}

// Слушаем сообщения от popup
chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.action === 'extractEmails') {
    const emailData = extractEmailData();
    sendResponse(emailData);
  }
});

// Наблюдаем за изменениями в DOM для отслеживания новых писем
const observer = new MutationObserver((_mutations) => {
  // В реальной версии здесь будет логика для обработки изменений
  // и поиска новых писем с контактными данными
});

// Начинаем наблюдение за изменениями
if (document.body) {
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}
