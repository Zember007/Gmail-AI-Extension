/**
 * Упрощенная версия Supabase клиента для Chrome extension
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Простая конфигурация Supabase
const SUPABASE_URL = 'https://miiiuybkltzdcuwbzprq.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1paWl1eWJrbHR6ZGN1d2J6cHJxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTYzODY1NzgsImV4cCI6MjA3MTk2MjU3OH0.9IpMXm_Nncs95mdGiJHJgS_xLAZVMcgflCzbem--bw8';

// Типы для базы данных (упрощенные)
export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string;
          google_id: string;
          name: string | null;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
      };
      leads: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          company: string | null;
          email: string;
          phone: string | null;
          subject: string;
          date: string;
          gmail_url: string;
          gmail_message_id: string;
          confidence_score: number;
          lead_type: string | null;
          summary: string | null;
          is_processed: boolean;
          created_at: string;
          updated_at: string;
        };
      };
    };
  };
}

// Создаем простой клиент
let supabaseClient: SupabaseClient<Database> | null = null;

export function getSupabaseClient(): SupabaseClient<Database> {
  if (!supabaseClient) {
    console.log('Создаем Supabase клиент...');
    
    supabaseClient = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        storageKey: 'gmail-extension-auth',
        storage: {
          getItem: async (key: string) => {
            try {
              const result = await chrome.storage.local.get([key]);
              return result[key] || null;
            } catch (error) {
              console.error('Ошибка получения из storage:', error);
              return null;
            }
          },
          setItem: async (key: string, value: string) => {
            try {
              await chrome.storage.local.set({ [key]: value });
            } catch (error) {
              console.error('Ошибка сохранения в storage:', error);
            }
          },
          removeItem: async (key: string) => {
            try {
              await chrome.storage.local.remove([key]);
            } catch (error) {
              console.error('Ошибка удаления из storage:', error);
            }
          },
        },
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
    
    console.log('Supabase клиент создан');
  }
  
  return supabaseClient;
}

// Простые функции для работы с авторизацией
export async function signInWithGoogle() {
  const client = getSupabaseClient();
  return await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      scopes: 'email profile https://www.googleapis.com/auth/gmail.readonly',
      redirectTo: chrome.runtime.getURL('src/popup/popup.html'),
    },
  });
}

export async function signOut() {
  const client = getSupabaseClient();
  return await client.auth.signOut();
}

export async function getCurrentUser() {
  const client = getSupabaseClient();
  const { data: { user } } = await client.auth.getUser();
  return user;
}

export async function getCurrentSession() {
  const client = getSupabaseClient();
  const { data: { session } } = await client.auth.getSession();
  return session;
}

// Функции для работы с лидами
export async function getUserLeads() {
  const client = getSupabaseClient();
  const user = await getCurrentUser();
  
  if (!user) {
    throw new Error('Пользователь не авторизован');
  }

  const { data, error } = await client
    .from('leads')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Ошибка получения лидов: ${error.message}`);
  }

  return data || [];
}

export async function saveLead(lead: {
  name: string;
  company: string | null;
  email: string;
  phone: string | null;
  subject: string;
  date: string;
  gmail_url: string;
  gmail_message_id: string;
  confidence_score: number;
  lead_type: string | null;
  summary: string | null;
}) {
  const client = getSupabaseClient();
  const user = await getCurrentUser();
  
  if (!user) {
    throw new Error('Пользователь не авторизован');
  }

  const { data, error } = await client
    .from('leads')
    .insert({
      user_id: user.id,
      ...lead,
      is_processed: true,
    })
    .select('id')
    .single();

  if (error) {
    throw new Error(`Ошибка сохранения лида: ${error.message}`);
  }

  return data.id;
}
