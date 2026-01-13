// Edge Function for Gmail API interactions
// URL: https://your-project.supabase.co/functions/v1/gmail-api

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

interface GmailMessage {
  id: string
  threadId: string
  labelIds: string[]
  snippet: string
  payload: {
    headers: Array<{ name: string; value: string }>
    body?: { data?: string }
    parts?: Array<{
      mimeType: string
      body?: { data?: string }
    }>
  }
  internalDate: string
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

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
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
      case 'getMessages':
        result = await getGmailMessages(params.accessToken, params.options || {})
        break
      case 'getMessage':
        result = await getGmailMessage(params.accessToken, params.messageId)
        break
      case 'getRecentMessages':
        result = await getRecentGmailMessages(params.accessToken, params.days || 7)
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
    console.error('Gmail API Error:', error)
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

async function makeGmailRequest(endpoint: string, accessToken: string): Promise<any> {
  const response = await fetch(`https://www.googleapis.com/gmail/v1${endpoint}`, {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    }
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Gmail API error: ${response.status} ${response.statusText} - ${error}`)
  }

  return response.json()
}

async function getGmailMessages(accessToken: string, options: {
  maxResults?: number
  query?: string
  labelIds?: string[]
} = {}): Promise<{ messages: { id: string; threadId: string }[]; nextPageToken?: string }> {
  const params = new URLSearchParams({
    maxResults: (options.maxResults || 50).toString(),
    ...(options.query && { q: options.query }),
    ...(options.labelIds && { labelIds: options.labelIds.join(',') })
  })

  return makeGmailRequest(`/users/me/messages?${params}`, accessToken)
}

async function getGmailMessage(accessToken: string, messageId: string): Promise<GmailMessage> {
  return makeGmailRequest(`/users/me/messages/${messageId}`, accessToken)
}

function decodeBase64(data: string): string {
  try {
    // Gmail uses base64url encoding
    const base64 = data.replace(/-/g, '+').replace(/_/g, '/')
    return decodeURIComponent(escape(atob(base64)))
  } catch (error) {
    console.error('Base64 decode error:', error)
    return ''
  }
}

function getHeader(message: GmailMessage, headerName: string): string {
  const header = message.payload.headers.find(h => 
    h.name.toLowerCase() === headerName.toLowerCase()
  )
  return header?.value || ''
}

function extractBody(message: GmailMessage): string {
  // Try to get text content
  if (message.payload.body?.data) {
    return decodeBase64(message.payload.body.data)
  }

  // Search in message parts
  if (message.payload.parts) {
    for (const part of message.payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64(part.body.data)
      }
    }
    
    // If no text/plain, try text/html
    for (const part of message.payload.parts) {
      if (part.mimeType === 'text/html' && part.body?.data) {
        const htmlContent = decodeBase64(part.body.data)
        // Simple HTML tag removal
        return htmlContent.replace(/<[^>]*>/g, '').replace(/&[^;]+;/g, ' ')
      }
    }
  }

  return message.snippet || ''
}

function processMessage(message: GmailMessage): ProcessedEmail {
  return {
    id: message.id,
    threadId: message.threadId,
    subject: getHeader(message, 'Subject'),
    from: getHeader(message, 'From'),
    to: getHeader(message, 'To'),
    date: new Date(parseInt(message.internalDate)).toISOString(),
    body: extractBody(message),
    snippet: message.snippet
  }
}

async function getRecentGmailMessages(accessToken: string, days: number = 7): Promise<ProcessedEmail[]> {
  try {
    // Query for recent messages
    const sinceDate = new Date()
    sinceDate.setDate(sinceDate.getDate() - days)
    const dateQuery = sinceDate.toISOString().split('T')[0].replace(/-/g, '/')
    
    const query = `after:${dateQuery} in:inbox`
    
    console.log('Gmail API query:', query)
    
    const messagesList = await getGmailMessages(accessToken, {
      maxResults: 100,
      query: query
    })

    if (!messagesList.messages || messagesList.messages.length === 0) {
      console.log('No messages found')
      return []
    }

    console.log(`Found ${messagesList.messages.length} messages`)

    // Get details for each message in batches
    const messages: ProcessedEmail[] = []
    const batchSize = 10
    
    for (let i = 0; i < messagesList.messages.length; i += batchSize) {
      const batch = messagesList.messages.slice(i, i + batchSize)
      
      const batchPromises = batch.map(async (msg) => {
        try {
          const fullMessage = await getGmailMessage(accessToken, msg.id)
          return processMessage(fullMessage)
        } catch (error) {
          console.error(`Error getting message ${msg.id}:`, error)
          return null
        }
      })

      const batchResults = await Promise.all(batchPromises)
      messages.push(...batchResults.filter((msg): msg is ProcessedEmail => msg !== null))
      
      // Small delay between batches
      if (i + batchSize < messagesList.messages.length) {
        await new Promise(resolve => setTimeout(resolve, 100))
      }
    }

    console.log(`Processed ${messages.length} messages`)
    return messages
  } catch (error) {
    console.error('Error getting recent Gmail messages:', error)
    throw error
  }
}