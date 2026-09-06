const API_STORAGE_KEY = 'onconexo_api_base_url';

function resolveApiBaseUrl() {
  const query = new URLSearchParams(window.location.search).get('api')?.trim();
  if (query && /^https?:\/\//i.test(query)) {
    try {
      const candidate = new URL(query);
      if (['localhost', '127.0.0.1', '[::1]', '::1'].includes(candidate.hostname)) {
        const normalized = candidate.origin.replace(/\/$/, '');
        localStorage.setItem(API_STORAGE_KEY, normalized);
        window.history.replaceState({}, document.title, `${window.location.pathname}${window.location.hash}`);
        return normalized;
      }
    } catch {
      // A URL configurada pelo Launcher será ignorada se não for válida.
    }
  }

  const frontendServidoPelaApi = ['http:', 'https:'].includes(window.location.protocol)
    && !['5173', '4173'].includes(window.location.port);

  return (
    localStorage.getItem(API_STORAGE_KEY)
    || import.meta.env.VITE_API_URL
    || (frontendServidoPelaApi ? window.location.origin : '')
    || 'http://localhost:3000'
  ).replace(/\/$/, '');
}

const API_BASE_URL = resolveApiBaseUrl();

type Tokens = {
  accessToken: string;
  refreshToken: string;
};

type AuthPayload = {
  user: unknown;
  tokens: Tokens;
};

type RegisterInput = {
  name: string;
  email: string;
  password: string;
  crm: string;
  specialty: string;
  institution?: string;
  inviteCode?: string;
};

export class ApiClientError extends Error {
  status?: number;
  code?: string;
}

async function requestJson<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init.headers
      }
    });
  } catch {
    const error = new ApiClientError(`Não foi possível conectar ao backend em ${API_BASE_URL}. Confira o status da API no Launcher.`);
    error.code = 'NETWORK_ERROR';
    throw error;
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const retryAfter = Number(response.headers.get('retry-after') || 0);
    const rateLimitMessage = retryAfter > 0
      ? `Muitas solicitacoes em pouco tempo. Tente novamente em cerca de ${retryAfter} segundo(s).`
      : 'Muitas solicitacoes em pouco tempo. Aguarde alguns segundos e tente novamente.';
    const error = new ApiClientError(
      payload?.message
      || (response.status === 429 ? rateLimitMessage : 'Não foi possível concluir a operação.'),
    );
    error.status = response.status;
    error.code = payload?.code || (response.status === 429 ? 'RATE_LIMITED' : undefined);
    throw error;
  }

  return payload as T;
}

export function saveAuthSession(data: AuthPayload) {
  localStorage.setItem('gemeo_access_token', data.tokens.accessToken);
  localStorage.setItem('gemeo_refresh_token', data.tokens.refreshToken);
  localStorage.setItem('gemeo_user', JSON.stringify(data.user));
}

export { API_BASE_URL, requestJson };

export async function loginWithPassword(email: string, password: string) {
  const payload = await requestJson<{ data: AuthPayload }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
  saveAuthSession(payload.data);
}

export async function registerProfessional(input: RegisterInput) {
  const payload = await requestJson<{ data: AuthPayload }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ ...input, role: 'doctor' })
  });
  saveAuthSession(payload.data);
}

export async function loginWithHospitalSso() {
  const payload = await requestJson<{ data: AuthPayload }>('/api/auth/sso/hospital', {
    method: 'POST'
  });
  saveAuthSession(payload.data);
}

export async function requestPasswordReset(email: string) {
  const payload = await requestJson<{ data: { message: string; resetToken?: string } }>('/api/auth/password-reset/request', {
    method: 'POST',
    body: JSON.stringify({ email })
  });
  return payload.data;
}

export async function confirmPasswordReset(token: string, password: string) {
  const payload = await requestJson<{ data: AuthPayload }>('/api/auth/password-reset/confirm', {
    method: 'POST',
    body: JSON.stringify({ token, password })
  });
  saveAuthSession(payload.data);
}
