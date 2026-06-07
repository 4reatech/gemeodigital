export type UsuarioSessao = {
  id: string;
  name: string;
  email: string;
  role: string;
  crm?: string;
  specialty?: string;
  institution?: string;
};

export function getAccessToken() {
  return localStorage.getItem('gemeo_access_token');
}

export function getUsuarioSessao(): UsuarioSessao | null {
  try {
    const bruto = localStorage.getItem('gemeo_user');
    return bruto ? (JSON.parse(bruto) as UsuarioSessao) : null;
  } catch {
    return null;
  }
}

export function limparSessao() {
  localStorage.removeItem('gemeo_access_token');
  localStorage.removeItem('gemeo_refresh_token');
  localStorage.removeItem('gemeo_user');
}
