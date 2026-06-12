// open AI API client setup and helper functions

import OpenAI from 'openai'
export const EMBEDDING_MODEL = 'text-embedding-3-small'
export const CHAT_MODEL = 'gpt-4o-mini'

export const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})