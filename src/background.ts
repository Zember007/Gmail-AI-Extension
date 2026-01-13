/**
 * Новый background script с архитектурой через Edge Functions
 * Убирает прямое обращение к внешним API, использует централизованные сервисы
 */

import { AuthService } from './lib/auth';
import { ApiClient } from './lib/api-client';
import { GmailService } from './lib/gmail-new';
import { OpenAIService } from './lib/openai-new';
import { SupabaseAuthService } from './lib/auth-supabase';

console.log('Gmail AI Leads Collector: Background script загружен (новая архитектура)');

// Обработка установки расширения
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('Расширение Gmail AI Leads Collector установлено');
    
    // Инициализация базовых настроек (без API ключей)
    chrome.storage.local.set({
      'settings': {
        daysToAnalyze: 7,
        minConfidence: 50,
        autoAnalyze: false
      }
    });
  }
});

// Обработка сообщений от popup
chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  console.log('Получено сообщение:', request.action);

  switch (request.action) {
    case 'analyzeEmailsNewArch':
      handleAnalyzeEmailsNewArch(request.data, sendResponse);
      return true; // Асинхронный ответ

    case 'getAuthState':
      handleGetAuthState(sendResponse);
      return true;

    case 'authenticate':
      handleAuthenticate(sendResponse);
      return true;

    case 'logout':
      handleLogout(sendResponse);
      return true;

    case 'checkApiHealth':
      handleCheckApiHealth(sendResponse);
      return true;

    // Совместимость со старой архитектурой
    case 'analyzeEmails':
      handleAnalyzeEmailsLegacy(request.data, sendResponse);
      return true;

    default:
      sendResponse({ success: false, error: 'Неизвестное действие' });
  }
});

/**
 * Обработка анализа писем через новую архитектуру (Edge Functions)
 */
async function handleAnalyzeEmailsNewArch(
  data: { daysToAnalyze?: number; useEdgeFunctions?: boolean }, 
  sendResponse: (response: any) => void
) {
  try {
    console.log('Начинаем анализ писем через Edge Functions...');

    // Проверяем авторизацию в Supabase
    if (!SupabaseAuthService.isAuthenticated()) {
      sendResponse({ success: false, error: 'Требуется авторизация в Supabase' });
      return;
    }

    // Проверяем авторизацию Gmail
    const authState = await AuthService.getAuthState();
    if (!authState.isAuthenticated || !authState.token) {
      sendResponse({ success: false, error: 'Требуется авторизация в Google Gmail' });
      return;
    }

    // Обновляем токен если необходимо
    const token = await AuthService.refreshTokenIfNeeded();
    if (!token) {
      sendResponse({ success: false, error: 'Не удалось обновить токен Gmail' });
      return;
    }

    // Проверяем доступность Edge Functions
    const apiHealth = await ApiClient.checkFunctionsHealth();
    if (!apiHealth.gmail || !apiHealth.openai) {
      sendResponse({ 
        success: false, 
        error: `API сервисы недоступны. Gmail: ${apiHealth.gmail ? 'OK' : 'FAIL'}, OpenAI: ${apiHealth.openai ? 'OK' : 'FAIL'}` 
      });
      return;
    }

    const daysToAnalyze = data.daysToAnalyze || 7;

    // Отправляем обновление прогресса
    sendProgressUpdate('Получение писем из Gmail через Edge Function...', 10);

    // Получаем письма через Edge Function
    const emails = await GmailService.getRecentMessages(token.access_token, daysToAnalyze);
    console.log(`Получено ${emails.length} писем через Edge Function`);

    if (emails.length === 0) {
      sendResponse({ success: true, leads: [], message: 'Письма для анализа не найдены' });
      return;
    }

    sendProgressUpdate('Фильтрация потенциальных лидов...', 30);

    // Фильтруем потенциальных лидов
    const potentialLeads = GmailService.filterPotentialLeads(emails);
    console.log(`Найдено ${potentialLeads.length} потенциальных лидов для анализа`);

    if (potentialLeads.length === 0) {
      sendResponse({ success: true, leads: [], message: 'Потенциальные лиды не найдены' });
      return;
    }

    sendProgressUpdate('Анализ писем через OpenAI Edge Function...', 50);

    // Анализируем письма через Edge Function
    const leads = await OpenAIService.analyzeEmails(
      potentialLeads,
      'gpt-3.5-turbo',
      (processed, total) => {
        const progress = 50 + Math.round((processed / total) * 40);
        sendProgressUpdate(`Анализ письма ${processed} из ${total}...`, progress);
      }
    );

    sendProgressUpdate('Анализ завершен успешно!', 100);

    console.log(`Анализ завершен. Найдено ${leads.length} лидов`);
    sendResponse({ 
      success: true, 
      leads, 
      message: `Найдено ${leads.length} лидов из ${emails.length} писем` 
    });

  } catch (error) {
    console.error('Ошибка анализа писем через Edge Functions:', error);
    sendResponse({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Неизвестная ошибка при анализе' 
    });
  }
}

/**
 * Проверка состояния API через Edge Functions
 */
async function handleCheckApiHealth(sendResponse: (response: any) => void) {
  try {
    const health = await ApiClient.checkFunctionsHealth();
    sendResponse({ success: true, health });
  } catch (error) {
    console.error('Ошибка проверки состояния API:', error);
    sendResponse({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Ошибка проверки API',
      health: { gmail: false, openai: false }
    });
  }
}

/**
 * Legacy обработка анализа писем (совместимость)
 */
async function handleAnalyzeEmailsLegacy(
  data: { daysToAnalyze?: number }, 
  sendResponse: (response: any) => void
) {
  // Перенаправляем на новую архитектуру
  return handleAnalyzeEmailsNewArch({ ...data, useEdgeFunctions: true }, sendResponse);
}

/**
 * Получение состояния авторизации
 */
async function handleGetAuthState(sendResponse: (response: any) => void) {
  try {
    // Проверяем авторизацию Gmail
    const gmailAuthState = await AuthService.getAuthState();
    
    // Проверяем авторизацию Supabase
    const supabaseAuthState = SupabaseAuthService.getAuthState();
    
    sendResponse({ 
      success: true, 
      authState: {
        gmail: gmailAuthState,
        supabase: supabaseAuthState,
        isFullyAuthenticated: gmailAuthState.isAuthenticated && supabaseAuthState.isAuthenticated
      }
    });
  } catch (error) {
    console.error('Ошибка получения состояния авторизации:', error);
    sendResponse({ success: false, error: error instanceof Error ? error.message : 'Ошибка авторизации' });
  }
}

/**
 * Авторизация
 */
async function handleAuthenticate(sendResponse: (response: any) => void) {
  try {
    // Авторизация Gmail
    const gmailToken = await AuthService.authenticate();
    
    if (gmailToken) {
      sendResponse({ success: true, message: 'Авторизация Gmail прошла успешно' });
    } else {
      sendResponse({ success: false, error: 'Ошибка авторизации Gmail' });
    }
  } catch (error) {
    console.error('Ошибка авторизации:', error);
    sendResponse({ success: false, error: error instanceof Error ? error.message : 'Ошибка авторизации' });
  }
}

/**
 * Выход из системы
 */
async function handleLogout(sendResponse: (response: any) => void) {
  try {
    // Выход из Gmail
    await AuthService.logout();
    
    // Выход из Supabase
    await SupabaseAuthService.signOut();
    
    sendResponse({ success: true, message: 'Выход выполнен успешно' });
  } catch (error) {
    console.error('Ошибка выхода:', error);
    sendResponse({ success: false, error: error instanceof Error ? error.message : 'Ошибка выхода' });
  }
}

/**
 * Отправка обновлений прогресса в popup
 */
function sendProgressUpdate(message: string, progress: number) {
  chrome.runtime.sendMessage({
    action: 'progressUpdate',
    data: { message, progress }
  }).catch(() => {
    // Popup может быть закрыт - это нормально
  });
}

/**
 * Получение настроек
 */
async function getSettings(): Promise<{
  daysToAnalyze: number;
  minConfidence: number;
  autoAnalyze: boolean;
}> {
  try {
    const result = await chrome.storage.local.get(['settings']);
    return result.settings || {
      daysToAnalyze: 7,
      minConfidence: 50,
      autoAnalyze: false
    };
  } catch (error) {
    console.error('Ошибка получения настроек:', error);
    return {
      daysToAnalyze: 7,
      minConfidence: 50,
      autoAnalyze: false
    };
  }
}
