// Edge Function for OpenAI API interactions
// URL: https://your-project.supabase.co/functions/v1/openai-api

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

interface ProcessedEmail {
  id: string
  threadId: string
  subject: string
  from: string
  to: string
  date: string
  body: string
  snippet: string
}

interface LeadExtractionResult {
  isLead: boolean
  confidence: number
  extractedData?: {
    name?: string
    company?: string
    email?: string
    phone?: string
    leadType?: string
    summary?: string
  }
  reasoning?: string
}

interface Lead {
  id: string
  name: string
  company?: string
  email: string
  phone?: string
  subject: string
  date: string
  gmailUrl: string
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY')!
    
    if (!openaiApiKey) {
      throw new Error('OpenAI API key not configured')
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Get auth token from request
    const authorization = req.headers.get('Authorization')
    if (!authorization) {
      throw new Error('Authorization header required')
    }

    const token = authorization.replace('Bearer ', '')

    // Verify user authentication with Supabase
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      throw new Error('Invalid authentication')
    }

    const { action, ...params } = await req.json()

    let result: any

    switch (action) {
      case 'analyzeEmail':
        result = await analyzeEmailForLead(
          params.email, 
          openaiApiKey, 
          user.id, 
          supabase,
          params.model || 'gpt-3.5-turbo'
        )
        break
      case 'analyzeEmails':
        result = await analyzeEmailsBatch(
          params.emails, 
          openaiApiKey, 
          user.id, 
          supabase,
          params.model || 'gpt-3.5-turbo'
        )
        break
      default:
        throw new Error(`Unknown action: ${action}`)
    }

    return new Response(
      JSON.stringify({ success: true, data: result }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    )
  } catch (error) {
    console.error('OpenAI API Error:', error)
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message 
      }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    )
  }
})

function getLeadAnalysisPrompt(email: ProcessedEmail): string {
  return `
Проанализируй следующее письмо и определи, является ли отправитель потенциальным лидом (клиентом).

ПИСЬМО:
От: ${email.from}
Кому: ${email.to}
Тема: ${email.subject}
Дата: ${email.date}
Содержание: ${email.body}

ЗАДАЧА:
Определи, является ли это письмо от потенциального клиента/лида и извлеки контактную информацию.

КРИТЕРИИ ЛИДА:
- Запрос услуг или продуктов
- Предложение сотрудничества
- Коммерческие запросы
- Заинтересованность в бизнесе
- Запрос информации о продуктах/услугах

ОТВЕТ В JSON ФОРМАТЕ:
{
  "isLead": boolean,
  "confidence": number (0-100),
  "extractedData": {
    "name": "имя контакта",
    "company": "название компании",
    "email": "email адрес",
    "phone": "телефон",
    "leadType": "тип лида (B2B, B2C, партнер, etc)",
    "summary": "краткое описание запроса"
  },
  "reasoning": "краткое объяснение решения"
}

Если это НЕ лид (спам, newsletters, уведомления), установи isLead: false.
Извлекай только реальную контактную информацию из письма.
`
}

async function makeOpenAIRequest(apiKey: string, messages: any[], model: string = 'gpt-3.5-turbo'): Promise<any> {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: model,
      messages: messages,
      max_tokens: 500,
      temperature: 0.1, // Low temperature for more accurate results
      response_format: { type: 'json_object' }
    })
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(`OpenAI API error: ${response.status} ${response.statusText} - ${errorData.error?.message || 'Unknown error'}`)
  }

  return response.json()
}

async function analyzeEmailForLead(
  email: ProcessedEmail, 
  apiKey: string, 
  userId: string, 
  supabase: any,
  model: string = 'gpt-3.5-turbo'
): Promise<LeadExtractionResult> {
  let requestId: string | null = null
  
  try {
    // Save request to Supabase for monitoring
    const { data: requestData, error: requestError } = await supabase
      .from('openai_requests')
      .insert({
        user_id: userId,
        email_id: email.id,
        request_type: 'lead_analysis',
        request_data: {
          email: {
            from: email.from,
            subject: email.subject,
            date: email.date,
            body: email.body.substring(0, 1000) // Truncate for storage
          },
          config: {
            model: model,
            maxTokens: 500
          }
        },
        status: 'processing'
      })
      .select('id')
      .single()

    if (requestError) {
      console.error('Error saving OpenAI request:', requestError)
    } else {
      requestId = requestData.id
    }

    const prompt = getLeadAnalysisPrompt(email)
    
    const messages = [
      {
        role: 'system',
        content: 'Ты эксперт по анализу деловой переписки и выявлению потенциальных клиентов. Отвечай только в JSON формате.'
      },
      {
        role: 'user',
        content: prompt
      }
    ]

    const response = await makeOpenAIRequest(apiKey, messages, model)
    
    if (!response.choices || response.choices.length === 0) {
      throw new Error('Empty response from OpenAI API')
    }

    const content = response.choices[0].message.content
    const result = JSON.parse(content) as LeadExtractionResult
    
    // Validate result
    if (typeof result.isLead !== 'boolean' || typeof result.confidence !== 'number') {
      throw new Error('Invalid response format from OpenAI')
    }

    // Calculate cost
    const tokensUsed = response.usage?.total_tokens || 0
    const cost = calculateCost(model, tokensUsed)

    // Update request with result
    if (requestId) {
      await supabase
        .from('openai_requests')
        .update({
          response_data: result,
          tokens_used: tokensUsed,
          cost: cost,
          status: 'completed'
        })
        .eq('id', requestId)
    }

    return result
  } catch (error) {
    console.error('Error analyzing email with OpenAI:', error)
    
    // Update request with error
    if (requestId) {
      await supabase
        .from('openai_requests')
        .update({
          status: 'failed',
          error_message: error instanceof Error ? error.message : 'Unknown error'
        })
        .eq('id', requestId)
    }
    
    throw error
  }
}

async function analyzeEmailsBatch(
  emails: ProcessedEmail[], 
  apiKey: string, 
  userId: string, 
  supabase: any,
  model: string = 'gpt-3.5-turbo'
): Promise<Lead[]> {
  const leads: Lead[] = []
  const total = emails.length

  console.log(`Starting analysis of ${total} emails with OpenAI...`)

  for (let i = 0; i < emails.length; i++) {
    const email = emails[i]
    
    try {
      const result = await analyzeEmailForLead(email, apiKey, userId, supabase, model)
      
      if (result.isLead && result.confidence >= 50) { // Minimum confidence threshold
        const lead: Lead = {
          id: email.id,
          name: result.extractedData?.name || extractNameFromEmail(email.from),
          company: result.extractedData?.company || extractCompanyFromEmail(email.from),
          email: result.extractedData?.email || extractEmailFromString(email.from),
          phone: result.extractedData?.phone || extractPhoneFromContent(email.body),
          subject: email.subject,
          date: email.date.split('T')[0], // Date only
          gmailUrl: `https://mail.google.com/mail/u/0/#inbox/${email.id}`
        }

        // Save lead to Supabase
        try {
          await supabase
            .from('leads')
            .insert({
              user_id: userId,
              name: lead.name,
              company: lead.company || null,
              email: lead.email,
              phone: lead.phone || null,
              subject: lead.subject,
              date: lead.date,
              gmail_url: lead.gmailUrl,
              gmail_message_id: email.id,
              confidence_score: result.confidence,
              lead_type: result.extractedData?.leadType || null,
              summary: result.extractedData?.summary || null,
            })
        } catch (supabaseError) {
          console.error('Error saving lead to Supabase:', supabaseError)
          // Continue processing even if save fails
        }

        leads.push(lead)
        console.log(`Found lead: ${lead.name} (${lead.company})`)
      }

      // Delay between requests to respect API limits
      if (i < emails.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000)) // 1 second between requests
      }
    } catch (error) {
      console.error(`Error analyzing email ${email.id}:`, error)
    }
  }

  console.log(`Analysis completed. Found ${leads.length} leads out of ${total} emails`)
  return leads
}

// Helper functions
function extractNameFromEmail(emailString: string): string {
  const nameMatch = emailString.match(/^([^<]+)</)
  if (nameMatch) {
    return nameMatch[1].trim().replace(/"/g, '')
  }

  const emailMatch = emailString.match(/([^@]+)@/)
  if (emailMatch) {
    return emailMatch[1].replace(/[._]/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
  }

  return 'Unknown'
}

function extractCompanyFromEmail(emailString: string): string {
  const emailMatch = emailString.match(/@([^>]+)/)
  if (emailMatch) {
    const domain = emailMatch[1].toLowerCase()
    
    const excludeDomains = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'mail.ru', 'yandex.ru']
    if (!excludeDomains.some(excluded => domain.includes(excluded))) {
      return domain.replace(/\.(com|ru|org|net)$/, '').replace(/\./g, ' ').replace(/\b\w/g, l => l.toUpperCase())
    }
  }

  return 'Not specified'
}

function extractEmailFromString(text: string): string {
  const emailMatch = text.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/)
  return emailMatch ? emailMatch[1] : ''
}

function extractPhoneFromContent(text: string): string {
  const phonePattern = /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/
  const phoneMatch = text.match(phonePattern)
  return phoneMatch ? phoneMatch[0] : ''
}

function calculateCost(model: string, tokensUsed: number): number {
  // Prices per 1000 tokens (in USD) as of 2024
  const pricing: Record<string, { input: number; output: number }> = {
    'gpt-3.5-turbo': { input: 0.0015, output: 0.002 },
    'gpt-3.5-turbo-1106': { input: 0.001, output: 0.002 },
    'gpt-4': { input: 0.03, output: 0.06 },
    'gpt-4-1106-preview': { input: 0.01, output: 0.03 },
    'gpt-4-turbo-preview': { input: 0.01, output: 0.03 },
  }

  const modelPricing = pricing[model] || pricing['gpt-3.5-turbo']
  
  // Simplified calculation - use average of input/output prices
  const averagePrice = (modelPricing.input + modelPricing.output) / 2
  
  return (tokensUsed / 1000) * averagePrice
}