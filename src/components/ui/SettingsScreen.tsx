/**
 * Новый экран настроек без управления токенами
 * Токены теперь управляются централизованно через Edge Functions
 */

import { useState, useEffect } from 'react';
import { Button } from './button';
import { Input } from './input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './card';
import { 
  Settings, 
  Save, 
  CheckCircle, 
  AlertCircle, 
  Loader2, 
  ArrowLeft,
  Users,
  Zap,
  Shield,
  Database
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface UserSettings {
  confidence_threshold: number;
  auto_process: boolean;
}

interface SettingsScreenProps {
  onBack: () => void;
}

export function SettingsScreen({ onBack }: SettingsScreenProps) {
  const [settings, setSettings] = useState<UserSettings>({
    confidence_threshold: 50,
    auto_process: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    loadUserSettings();
  }, []);

  const loadUserSettings = async () => {
    try {
      const userSettings = await supabase.getUserSettings();
      if (userSettings) {
        setSettings({
          confidence_threshold: userSettings.confidence_threshold || 50,
          auto_process: userSettings.auto_process || false,
        });
      }
    } catch (error) {
      console.error('Ошибка загрузки настроек:', error);
      setError('Ошибка загрузки настроек пользователя');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    setSuccess(null);

    try {
      await supabase.saveUserSettings(settings);
      setSuccess('Настройки сохранены успешно!');
      
      setTimeout(() => {
        setSuccess(null);
      }, 3000);
    } catch (error) {
      console.error('Ошибка сохранения настроек:', error);
      setError(error instanceof Error ? error.message : 'Ошибка сохранения настроек');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="w-96 bg-white">
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4">
          <div className="flex items-center gap-3">
            <div className="bg-white p-2 rounded-lg">
              <Settings className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <h1 className="text-lg font-bold">Настройки</h1>
              <p className="text-sm text-blue-100">Загрузка...</p>
            </div>
          </div>
        </div>
        <div className="p-6 text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-600" />
          <p className="text-gray-600">Загрузка настроек...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-96 max-h-[600px] bg-white">
      {/* Заголовок */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4">
        <div className="flex items-center gap-3">
          <Button
            onClick={onBack}
            variant="ghost"
            size="sm"
            className="text-white hover:bg-blue-600 p-1"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="bg-white p-2 rounded-lg">
            <Settings className="h-6 w-6 text-blue-600" />
          </div>
          <div className="flex-1">
            <h1 className="text-lg font-bold">Настройки</h1>
            <p className="text-sm text-blue-100">Пользовательские предпочтения</p>
          </div>
        </div>
      </div>

      {/* Контент */}
      <div className="p-4 max-h-[500px] overflow-y-auto space-y-4">
        {/* Настройки анализа */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Zap className="h-4 w-4" />
              Анализ лидов
            </CardTitle>
            <CardDescription>
              Настройки обработки и фильтрации лидов
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label htmlFor="confidence-threshold" className="block text-sm font-medium text-gray-700 mb-2">
                Минимальный порог уверенности: {settings.confidence_threshold}%
              </label>
              <input
                id="confidence-threshold"
                type="range"
                min="1"
                max="100"
                value={settings.confidence_threshold}
                onChange={(e) => setSettings(prev => ({ 
                  ...prev, 
                  confidence_threshold: parseInt(e.target.value) 
                }))}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
              />
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>1%</span>
                <span>50%</span>
                <span>100%</span>
              </div>
              <p className="text-xs text-gray-600 mt-2">
                Письма с более низким рейтингом уверенности будут отфильтрованы
              </p>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex-1">
                <label htmlFor="auto-process" className="text-sm font-medium text-gray-700">
                  Автоматическая обработка
                </label>
                <p className="text-xs text-gray-600 mt-1">
                  Автоматически анализировать новые письма
                </p>
              </div>
              <input
                id="auto-process"
                type="checkbox"
                checked={settings.auto_process}
                onChange={(e) => setSettings(prev => ({ 
                  ...prev, 
                  auto_process: e.target.checked 
                }))}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
            </div>
          </CardContent>
        </Card>

        {/* Информация о безопасности */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Shield className="h-4 w-4" />
              Безопасность и приватность
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 text-sm text-gray-600">
              <div className="flex items-start gap-2">
                <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                <p>Все API ключи хранятся централизованно и безопасно</p>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                <p>Ваши данные защищены через Supabase RLS политики</p>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                <p>Данные Gmail обрабатываются только на серверной стороне</p>
              </div>
              <div className="flex items-start gap-2">
                <Database className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                <p>Все обращения к внешним API проходят через Edge Functions</p>
              </div>
            </div>
          </CardContent>
        </Card>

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
            Назад
          </Button>
          <Button
            onClick={handleSave}
            className="flex-1 bg-blue-600 hover:bg-blue-700"
            disabled={isSaving}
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
      </div>
    </div>
  );
}
