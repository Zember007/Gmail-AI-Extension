/**
 * Экран настройки конфигурации Supabase
 */

import { useState, useEffect } from 'react';
import { Button } from './button';
import { Input } from './input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './card';
import { 
  getSupabaseConfig, 
  saveSupabaseConfig, 
  validateSupabaseConfig,
  type SupabaseEnvironmentConfig 
} from '@/config/supabase.config';
import { 
  Database, 
  Settings, 
  Save, 
  CheckCircle, 
  AlertCircle, 
  Loader2, 
  ExternalLink,
  ArrowLeft 
} from 'lucide-react';

interface SupabaseConfigScreenProps {
  onConfigSaved: () => void;
  onBack: () => void;
}

export function SupabaseConfigScreen({ onConfigSaved, onBack }: SupabaseConfigScreenProps) {
  const [config, setConfig] = useState<SupabaseEnvironmentConfig>({
    url: '',
    anonKey: '',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    loadExistingConfig();
  }, []);

  const loadExistingConfig = async () => {
    try {
      const existingConfig = await getSupabaseConfig();
      setConfig(existingConfig);
    } catch (error) {
      console.log('Конфигурация Supabase не найдена, используем пустые значения');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    setSuccess(null);

    try {
      // Валидируем конфигурацию
      if (!validateSupabaseConfig(config)) {
        throw new Error('Неверная конфигурация Supabase. Проверьте URL и API ключ.');
      }

      // Сохраняем конфигурацию
      await saveSupabaseConfig(config);
      
      setSuccess('Конфигурация Supabase сохранена успешно!');
      
      // Уведомляем родительский компонент
      setTimeout(() => {
        onConfigSaved();
      }, 1500);
    } catch (error) {
      console.error('Ошибка сохранения конфигурации:', error);
      setError(error instanceof Error ? error.message : 'Ошибка сохранения конфигурации');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUrlChange = (value: string) => {
    setConfig(prev => ({ ...prev, url: value }));
    setError(null);
    setSuccess(null);
  };

  const handleKeyChange = (value: string) => {
    setConfig(prev => ({ ...prev, anonKey: value }));
    setError(null);
    setSuccess(null);
  };

  if (isLoading) {
    return (
      <div className="w-96 bg-white">
        <div className="bg-gradient-to-r from-purple-600 to-purple-700 text-white p-4">
          <div className="flex items-center gap-3">
            <div className="bg-white p-2 rounded-lg">
              <Database className="h-6 w-6 text-purple-600" />
            </div>
            <div>
              <h1 className="text-lg font-bold">Настройка Supabase</h1>
              <p className="text-sm text-purple-100">Загрузка...</p>
            </div>
          </div>
        </div>
        <div className="p-6 text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-purple-600" />
          <p className="text-gray-600">Загрузка конфигурации...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-96 max-h-[600px] bg-white">
      {/* Заголовок */}
      <div className="bg-gradient-to-r from-purple-600 to-purple-700 text-white p-4">
        <div className="flex items-center gap-3">
          <Button
            onClick={onBack}
            variant="ghost"
            size="sm"
            className="text-white hover:bg-purple-600 p-1"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="bg-white p-2 rounded-lg">
            <Database className="h-6 w-6 text-purple-600" />
          </div>
          <div className="flex-1">
            <h1 className="text-lg font-bold">Настройка Supabase</h1>
            <p className="text-sm text-purple-100">Конфигурация базы данных</p>
          </div>
        </div>
      </div>

      {/* Контент */}
      <div className="p-4 max-h-[500px] overflow-y-auto">
        <Card className="border-0 shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Подключение к Supabase
            </CardTitle>
            <CardDescription>
              Настройте подключение к вашей базе данных Supabase для сохранения лидов и настроек.
            </CardDescription>
          </CardHeader>
          
          <CardContent className="space-y-4">
            {/* Инструкции */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-semibold text-sm text-blue-800 mb-2">
                Как получить данные для подключения:
              </h3>
              <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
                <li>Перейдите в панель управления Supabase</li>
                <li>Выберите ваш проект</li>
                <li>Перейдите в Settings → API</li>
                <li>Скопируйте Project URL и anon/public key</li>
              </ol>
              <Button
                variant="outline"
                size="sm"
                className="mt-2 text-blue-800 border-blue-300 hover:bg-blue-100"
                onClick={() => window.open('https://app.supabase.com', '_blank')}
              >
                <ExternalLink className="h-3 w-3 mr-1" />
                Открыть Supabase
              </Button>
            </div>

            {/* Поля ввода */}
            <div className="space-y-4">
              <div>
                <label htmlFor="supabase-url" className="block text-sm font-medium text-gray-700 mb-2">
                  Project URL
                </label>
                <Input
                  id="supabase-url"
                  type="url"
                  placeholder="https://xxxxx.supabase.co"
                  value={config.url}
                  onChange={(e) => handleUrlChange(e.target.value)}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">
                  URL вашего проекта Supabase
                </p>
              </div>

              <div>
                <label htmlFor="supabase-key" className="block text-sm font-medium text-gray-700 mb-2">
                  Anon/Public Key
                </label>
                <Input
                  id="supabase-key"
                  type="password"
                  placeholder="eyJ..."
                  value={config.anonKey}
                  onChange={(e) => handleKeyChange(e.target.value)}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Публичный ключ API (anon key)
                </p>
              </div>
            </div>

            {/* Сообщения */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
                  <div className="text-sm">
                    <p className="font-medium text-red-800">Ошибка</p>
                    <p className="text-red-700 mt-1">{error}</p>
                  </div>
                </div>
              </div>
            )}

            {success && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                <div className="flex items-start gap-2">
                  <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                  <div className="text-sm">
                    <p className="font-medium text-green-800">Успешно</p>
                    <p className="text-green-700 mt-1">{success}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Кнопки */}
            <div className="flex gap-2 pt-4">
              <Button
                onClick={onBack}
                variant="outline"
                className="flex-1"
                disabled={isSaving}
              >
                Отмена
              </Button>
              <Button
                onClick={handleSave}
                className="flex-1 bg-purple-600 hover:bg-purple-700"
                disabled={isSaving || !config.url || !config.anonKey}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Сохранение...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Сохранить
                  </>
                )}
              </Button>
            </div>

            {/* Примечание о безопасности */}
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs text-gray-600">
                <strong>Безопасность:</strong> Ваши данные подключения сохраняются локально в браузере 
                и используются только для подключения к вашей базе данных Supabase.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
