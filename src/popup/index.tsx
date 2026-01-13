/**
 * Новый главный компонент popup с архитектурой через Edge Functions
 * Убирает прямое управление токенами, использует централизованные API
 */

import { useState, useEffect, useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { LeadCard } from './LeadCard';
import { AuthScreen } from '@/components/ui/AuthScreen';
import { SettingsScreen } from '@/components/ui/SettingsScreen';
import { exportToCSV, Lead } from '@/utils/mockAnalyzer';
import { SupabaseAuthService, SupabaseAuthState } from '@/lib/auth-supabase';
import { supabase } from '@/lib/supabase';
import { ApiClient } from '@/lib/api-client';
import { 
  Search, 
  Download, 
  Mail, 
  Sparkles, 
  Loader2, 
  Settings, 
  AlertCircle, 
  CheckCircle,
  Shield,
  Zap
} from 'lucide-react';

type Screen = 'auth' | 'main' | 'settings';

interface ApiHealthStatus {
  gmail: boolean;
  openai: boolean;
  checking: boolean;
}

export function PopupApp() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('auth');
  const [authState, setAuthState] = useState<SupabaseAuthState>({
    isAuthenticated: false,
    user: null,
    session: null,
    isLoading: true
  });
  const [leads, setLeads] = useState<Lead[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [apiHealth, setApiHealth] = useState<ApiHealthStatus>({
    gmail: false,
    openai: false,
    checking: true
  });

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState({ message: '', progress: 0 });
  const [error, setError] = useState<string | null>(null);

  // Инициализация при запуске
  useEffect(() => {
    initializeApp();
  }, []);

  // Подписка на изменения авторизации
  useEffect(() => {
    const unsubscribe = SupabaseAuthService.subscribe((newAuthState) => {
      setAuthState(newAuthState);
      
      if (newAuthState.isAuthenticated && currentScreen === 'auth') {
        setCurrentScreen('main');
        loadUserData();
      } else if (!newAuthState.isAuthenticated && currentScreen !== 'auth') {
        setCurrentScreen('auth');
        setLeads([]);
      }
    });

    return unsubscribe;
  }, [currentScreen]);

  const initializeApp = async () => {
    try {
      // Инициализируем сервис авторизации
      await SupabaseAuthService.initialize();
      
      // Проверяем состояние Edge Functions
      await checkApiHealth();
    } catch (error) {
      console.error('Ошибка инициализации приложения:', error);
      setError('Ошибка подключения к серверу');
    }
  };

  const loadUserData = async () => {
    try {
      // Загружаем лиды пользователя
      await loadLeadsFromSupabase();
      
      // Проверяем доступность API
      await checkApiHealth();
    } catch (error) {
      console.error('Ошибка загрузки данных пользователя:', error);
    }
  };

  const checkApiHealth = async () => {
    setApiHealth(prev => ({ ...prev, checking: true }));
    
    try {
      const health = await ApiClient.checkFunctionsHealth();
      setApiHealth({
        gmail: health.gmail,
        openai: health.openai,
        checking: false
      });
    } catch (error) {
      console.error('Ошибка проверки состояния API:', error);
      setApiHealth({
        gmail: false,
        openai: false,
        checking: false
      });
    }
  };

  const loadLeadsFromSupabase = async () => {
    try {
      const supabaseLeads = await supabase.getUserLeads();
      const transformedLeads: Lead[] = supabaseLeads.map((lead: any) => ({
        id: lead.gmail_message_id,
        name: lead.name,
        company: lead.company || 'Не указана',
        email: lead.email,
        phone: lead.phone || '',
        subject: lead.subject,
        date: lead.date,
        gmailUrl: lead.gmail_url,
      }));
      
      setLeads(transformedLeads);
    } catch (error) {
      console.error('Ошибка загрузки лидов из Supabase:', error);
      setError('Ошибка загрузки данных');
    }
  };

  // Фильтрация лидов по поисковому запросу
  const filteredLeads = useMemo(() => {
    if (!searchQuery.trim()) return leads;
    
    const query = searchQuery.toLowerCase();
    return leads.filter(lead => 
      lead.name.toLowerCase().includes(query) ||
      lead.company.toLowerCase().includes(query) ||
      lead.email.toLowerCase().includes(query) ||
      lead.phone.includes(query) ||
      lead.subject.toLowerCase().includes(query)
    );
  }, [leads, searchQuery]);

  // Обработчики событий
  const handleLogout = async () => {
    try {
      await SupabaseAuthService.signOut();
    } catch (error) {
      console.error('Ошибка выхода:', error);
      setError('Ошибка при выходе из системы');
    }
  };

  const handleAnalyzeEmails = async () => {
    if (!apiHealth.gmail || !apiHealth.openai) {
      setError('API сервисы недоступны. Попробуйте позже или обратитесь к администратору.');
      return;
    }

    setAnalyzing(true);
    setError(null);
    setAnalysisProgress({ message: 'Подключение к Gmail...', progress: 10 });

    try {
      // Отправляем запрос в background script для анализа
      const response = await chrome.runtime.sendMessage({
        action: 'analyzeEmailsNewArch',
        data: { 
          daysToAnalyze: 7,
          useEdgeFunctions: true
        }
      });

      if (response.success) {
        setAnalysisProgress({ message: 'Загрузка результатов...', progress: 90 });
        
        // Обновляем лиды из Supabase
        await loadLeadsFromSupabase();
        
        setAnalysisProgress({ message: 'Анализ завершен успешно!', progress: 100 });
        
        // Скрываем прогресс через 2 секунды
        setTimeout(() => {
          setAnalyzing(false);
        }, 2000);
      } else {
        throw new Error(response.error || 'Произошла ошибка при анализе');
      }
    } catch (error) {
      console.error('Ошибка анализа:', error);
      setError(error instanceof Error ? error.message : 'Произошла ошибка при анализе');
      setAnalyzing(false);
    }
  };

  const handleExportCSV = () => {
    exportToCSV(filteredLeads);
  };

  // Проверяем готовность системы
  const isSystemReady = apiHealth.gmail && apiHealth.openai && !apiHealth.checking;

  // Рендер экранов
  if (currentScreen === 'auth') {
    return (
      <AuthScreen 
        onAuthSuccess={(authState) => {
          setAuthState(authState);
          setCurrentScreen('main');
          loadUserData();
        }}
        onAuthError={(error) => {
          setError(error);
        }}
      />
    );
  }

  if (currentScreen === 'settings') {
    return (
      <SettingsScreen
        onBack={() => setCurrentScreen('main')}
      />
    );
  }

  return (
    <div className="w-96 max-h-[600px] bg-white">
      {/* Заголовок */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4">
        <div className="flex items-center gap-3">
          <div className="bg-white p-2 rounded-lg">
            <Mail className="h-6 w-6 text-blue-600" />
          </div>
          <div className="flex-1">
            <h1 className="text-lg font-bold">Gmail AI Leads</h1>
            <p className="text-sm text-blue-100">
              {SupabaseAuthService.getUserName() || 'Коллектор лидов'}
            </p>
          </div>
          <Button
            onClick={() => setCurrentScreen('settings')}
            variant="ghost"
            size="sm"
            className="text-white hover:bg-blue-600"
          >
            <Settings className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Основной контент */}
      <div className="p-4">
        {/* Статус системы */}
        <div className="bg-gray-50 rounded-lg p-3 mb-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600">Статус системы:</span>
            <div className="flex items-center gap-2">
              {apiHealth.checking ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin text-blue-600" />
                  <span className="text-blue-600">Проверка...</span>
                </>
              ) : isSystemReady ? (
                <>
                  <CheckCircle className="h-3 w-3 text-green-600" />
                  <span className="text-green-600">Готов</span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-3 w-3 text-red-600" />
                  <span className="text-red-600">Недоступен</span>
                </>
              )}
            </div>
          </div>
          
          {!apiHealth.checking && (
            <div className="mt-2 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500">Gmail API:</span>
                <span className={apiHealth.gmail ? 'text-green-600' : 'text-red-600'}>
                  {apiHealth.gmail ? 'Активен' : 'Недоступен'}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500">OpenAI API:</span>
                <span className={apiHealth.openai ? 'text-green-600' : 'text-red-600'}>
                  {apiHealth.openai ? 'Активен' : 'Недоступен'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Предупреждение о недоступности системы */}
        {!isSystemReady && !apiHealth.checking && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-yellow-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm">
                <p className="font-medium text-yellow-800">Система временно недоступна</p>
                <p className="text-yellow-700 mt-1">
                  Сервисы API не отвечают. Обратитесь к администратору или попробуйте позже.
                </p>
                <Button
                  onClick={checkApiHealth}
                  variant="outline"
                  size="sm"
                  className="mt-2 text-yellow-800 border-yellow-300 hover:bg-yellow-100"
                >
                  Проверить снова
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Ошибка */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm">
                <p className="font-medium text-red-800">Ошибка</p>
                <p className="text-red-700 mt-1">{error}</p>
                <Button
                  onClick={() => setError(null)}
                  variant="outline"
                  size="sm"
                  className="mt-2 text-red-800 border-red-300 hover:bg-red-100"
                >
                  Закрыть
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Поиск и кнопки */}
        <div className="space-y-3 mb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Поиск по лидам..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          
          <div className="flex gap-2">
            <Button
              onClick={handleAnalyzeEmails}
              variant="outline"
              size="sm"
              className="flex items-center gap-2 flex-1"
              disabled={analyzing || !isSystemReady}
            >
              {analyzing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {isSystemReady ? 'Анализировать' : 'Недоступно'}
            </Button>
            
            <Button
              onClick={handleExportCSV}
              variant="outline"
              size="sm"
              className="flex items-center gap-2 flex-1"
              disabled={filteredLeads.length === 0}
            >
              <Download className="h-4 w-4" />
              Экспорт CSV
            </Button>
          </div>
        </div>

        {/* Прогресс анализа */}
        {analyzing && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                <span className="text-sm font-medium text-blue-800">
                  {analysisProgress.message}
                </span>
              </div>
              <div className="w-full bg-blue-200 rounded-full h-2">
                <div 
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${analysisProgress.progress}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Статистика */}
        <div className="bg-gray-50 rounded-lg p-3 mb-4">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Найдено лидов:</span>
            <span className="font-semibold text-gray-900">
              {filteredLeads.length} из {leads.length}
            </span>
          </div>
        </div>

        {/* Список лидов */}
        <div className="max-h-[400px] overflow-y-auto">
          {filteredLeads.length === 0 ? (
            <div className="text-center py-8">
              <Mail className="h-12 w-12 mx-auto mb-3 text-gray-300" />
              <p className="text-gray-500 text-sm">
                {searchQuery ? 'Лиды не найдены' : leads.length === 0 ? 'Начните анализ для поиска лидов' : 'Лиды не обнаружены'}
              </p>
              <p className="text-gray-400 text-xs mt-1">
                {searchQuery ? 'Попробуйте изменить поисковый запрос' : 
                 leads.length === 0 ? 'Нажмите "Анализировать" для поиска лидов в Gmail' : 
                 'Попробуйте настроить другие критерии поиска'}
              </p>
            </div>
          ) : (
            <div className="space-y-0">
              {filteredLeads.map(lead => (
                <LeadCard key={lead.id} lead={lead} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Футер */}
      <div className="border-t border-gray-200 p-3 bg-gray-50">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <div className="flex items-center gap-1">
            <Shield className="h-3 w-3" />
            <span>Безопасно через Edge Functions</span>
          </div>
          <div className="flex items-center gap-1">
            <Sparkles className="h-3 w-3" />
            <span>Powered by AI</span>
          </div>
        </div>
      </div>
    </div>
  );
}
