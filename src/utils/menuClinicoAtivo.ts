/* Determina se um item do menu clínico lateral deve aparecer como ativo */

export function menuClinicoEstaAtivo(to: string, pathname: string): boolean {
  if (to === '/dashboard') return pathname === '/dashboard' || pathname === '/triagens';
  if (to === '/pacientes') return pathname === '/pacientes' || pathname.startsWith('/pacientes/');
  if (to === '/exames') return pathname === '/exames';
  return pathname === to;
}
