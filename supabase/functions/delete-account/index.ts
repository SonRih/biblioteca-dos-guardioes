/**
 * Exclusão de conta (ADR-019, doc 06 §12). Exige confirmação forte (o próprio
 * username) e reautenticação: senha, ou login feito há no máximo 10 minutos
 * (contas só com Google). Ordem:
 *   1. participações em conclusões alheias viram REMOVED;
 *   2. arquivos do Storage em {user_id}/ (pela Storage API);
 *   3. credenciais de integração — ainda não existem (Fase de Integrações);
 *   4. auth.users, com cascata de todos os dados pessoais.
 * O pedido fica em data_requests (sem FK) como prova de atendimento.
 */
import { decodeJwtPayload, isRecentLogin } from '../_shared/auth.ts';
import { allowedOrigins, corsHeaders, errorResponse, json } from '../_shared/http.ts';
import {
  adminClient,
  anonClient,
  authenticate,
  listAllObjects,
  removeObjects,
} from '../_shared/supabase.ts';

const RECENT_LOGIN_SECONDS = 10 * 60;
const MAX_BODY_BYTES = 2048;
const BUCKETS = ['captures', 'avatars', 'companion-photos', 'exports'];

interface DeleteRequest {
  confirmUsername: string;
  password?: string;
}

function parseBody(text: string): DeleteRequest | null {
  try {
    const body = JSON.parse(text) as Record<string, unknown>;
    const { confirmUsername, password } = body;
    if (typeof confirmUsername !== 'string' || confirmUsername.length > 64) {
      return null;
    }
    if (password !== undefined && (typeof password !== 'string' || password.length > 128)) {
      return null;
    }
    return password === undefined ? { confirmUsername } : { confirmUsername, password };
  } catch {
    return null;
  }
}

Deno.serve(async (request) => {
  const cors = corsHeaders(request, allowedOrigins(Deno.env.get('APP_ORIGINS')));
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }
  if (request.method !== 'POST') {
    return errorResponse('method_not_allowed', cors);
  }

  const admin = adminClient();
  const auth = await authenticate(request, admin);
  if (!auth) {
    return errorResponse('unauthorized', cors);
  }
  const { user, token } = auth;

  const text = await request.text();
  const body = text.length <= MAX_BODY_BYTES ? parseBody(text) : null;
  if (!body) {
    return errorResponse('invalid_request', cors);
  }

  const profile = await admin.from('profiles').select('username').eq('id', user.id).single();
  if (profile.error) {
    return errorResponse('internal_error', cors);
  }
  if (body.confirmUsername.trim().toLowerCase() !== profile.data.username.toLowerCase()) {
    return errorResponse('confirmation_mismatch', cors);
  }

  if (body.password !== undefined) {
    if (!user.email) {
      return errorResponse('reauthentication_failed', cors);
    }
    const check = await anonClient().auth.signInWithPassword({
      email: user.email,
      password: body.password,
    });
    if (check.error || check.data.user.id !== user.id) {
      return errorResponse('reauthentication_failed', cors);
    }
  } else if (
    !isRecentLogin(decodeJwtPayload(token), Math.floor(Date.now() / 1000), RECENT_LOGIN_SECONDS)
  ) {
    return errorResponse('reauthentication_required', cors);
  }

  const created = await admin
    .from('data_requests')
    .insert({ user_id: user.id, type: 'DELETE_ACCOUNT', status: 'PROCESSING' })
    .select('id')
    .single();
  if (created.error) {
    return errorResponse('internal_error', cors);
  }
  const requestId = created.data.id;

  try {
    const prepared = await admin.rpc('prepare_account_deletion', { p_user_id: user.id });
    if (prepared.error) {
      throw prepared.error;
    }
    for (const bucket of BUCKETS) {
      await removeObjects(admin, bucket, await listAllObjects(admin, bucket, user.id));
    }
    const deleted = await admin.auth.admin.deleteUser(user.id);
    if (deleted.error) {
      throw deleted.error;
    }
    await admin
      .from('data_requests')
      .update({ status: 'DONE', completed_at: new Date().toISOString() })
      .eq('id', requestId);
    return json({ deleted: true }, 200, cors);
  } catch (error) {
    console.error('delete-account falhou', {
      requestId,
      error: error instanceof Error ? error.name : 'erro',
    });
    await admin
      .from('data_requests')
      .update({ status: 'FAILED', completed_at: new Date().toISOString() })
      .eq('id', requestId);
    return errorResponse('internal_error', cors);
  }
});
