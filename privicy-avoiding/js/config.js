// ============================================
// Supabase Configuration
// ============================================
// IMPORTANT: Replace these with your actual Supabase project credentials.
// You can find them in your Supabase dashboard: Settings > API
// ============================================

const SUPABASE_CONFIG = {
    url: 'https://pnqkkmazpkcmdzltkxgv.supabase.co', // <-- REPLACE with your Supabase URL
    anonKey: 'sb_publishable_8P837iCGypFPT7tMchtZjg_LdUryt7P', // <-- REPLACE with your Supabase anon key
    bucketName: 'printjob',
    tableName: 'print_jobs',
};

// Initialize Supabase client
const supabaseClient = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);

// Export for use in other scripts
window.SUPABASE_CONFIG = SUPABASE_CONFIG;
window.supabase = supabaseClient;

console.log('Supabase client initialized.');