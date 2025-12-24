import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://wyfiyoirmfmfxdrpuqjc.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind5Zml5b2lybWZtZnhkcnB1cWpjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI4OTI2NjgsImV4cCI6MjA3ODQ2ODY2OH0.ecW39UYQIiM-1Vxn2WWq7gdLR_VvCa7a_FxyeUXtsgY';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});