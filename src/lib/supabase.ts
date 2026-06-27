import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL = import.meta.env.PUBLIC_SUPABASE_URL || '';
const KEY = import.meta.env.PUBLIC_SUPABASE_ANON_KEY || '';

export const isConfigured = !!URL && !!KEY;

// Lazy init: createClient throws on empty URL, so only build it when configured.
let _client: SupabaseClient | null = null;
function client(): SupabaseClient | null {
  if (!isConfigured) return null;
  if (!_client) _client = createClient(URL, KEY, { auth: { persistSession: false } });
  return _client;
}

// Submit a complete intake response. Inserts into the `responses` table
// and uploads any files to the `uploads` bucket under a path keyed by submissionId.
export async function submitIntakeResponse(
  response: Record<string, unknown>,
  files: File[]
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = client();
  if (!supabase) {
    return { ok: false, error: 'Supabase is not configured. PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY must be set at build time.' };
  }

  // 1. Insert structured response
  const { data, error } = await supabase
    .from('responses')
    .insert({
      client_name: response.clientName ?? null,
      segment: response.segment ?? 'other',
      payload: response,
    })
    .select('id')
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? 'Insert failed' };
  }

  const submissionId = String(data.id);

  // 2. Upload each file under a path keyed by submission id
  const uploadedPaths: string[] = [];
  for (const file of files) {
    const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, '_');
    const path = `${submissionId}/${Date.now()}-${safeName}`;
    const { error: upErr } = await supabase.storage.from('uploads').upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    });
    if (upErr) {
      console.error('Upload failed for', file.name, upErr);
    } else {
      uploadedPaths.push(path);
    }
  }

  // 3. Update the response with the uploaded file paths
  if (uploadedPaths.length > 0) {
    await supabase
      .from('responses')
      .update({ uploaded_file_paths: uploadedPaths })
      .eq('id', submissionId);
  }

  return { ok: true, id: submissionId };
}
