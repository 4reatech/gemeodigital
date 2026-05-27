/* ─────────────────────────────────────────────
   AppRoutes.tsx — Mapa de rotas da aplicação
   Importado por App.tsx → renderizado dentro do BrowserRouter de main.tsx

   GRUPOS DE ROTAS:
   ├── Autenticação:  /, /login, /cadastro, /recuperar-senha
   ├── Triagem:       /dashboard, /triagens (alias do dashboard)
   ├── Pacientes:     /pacientes, /pacientes/novo, /pacientes/:id
   ├── Perfil:        /pacientes/:id/anamnese, /resultados, /historico, /exames
   ├── Simulação:     /pacientes/:id/simulacao (via perfil do paciente)
   ├── Decisão:       /pacientes/:id/tomada-decisao
   └── Gestão:        /alertas, /consultas, /exames, /relatorios, /profissionais, /configuracoes

   REDIRECIONAMENTOS LEGADOS:
   - /novopaciente        → /pacientes/novo   (URL antiga do protótipo anterior)
   - /dadospaciente/:id   → /pacientes        (URL antiga do protótipo anterior)
   - /* (qualquer rota não mapeada) → /       (evita tela branca)
   ───────────────────────────────────────────── */

import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Alertas }          from '../pages/Alertas/Alertas';
import { Anamnese }         from '../pages/Anamnese/Anamnese';
import { Cadastro }         from '../pages/Cadastro/Cadastro';
import { Configuracoes }    from '../pages/Configuracoes/Configuracoes';
import { Consultas }        from '../pages/Consultas/Consultas';
import { Dashboard }        from '../pages/Dashboard/Dashboard';
import { DetalhesPaciente } from '../pages/DetalhesPaciente/DetalhesPaciente';
import { Exames }           from '../pages/Exames/Exames';
import { Historico }        from '../pages/Historico/Historico';
import { Home }             from '../pages/Home/Home';
import { Login }            from '../pages/Login/Login';
import { NovoPaciente }     from '../pages/NovoPaciente/NovoPaciente';
import { Pacientes }        from '../pages/Pacientes/Pacientes';
import { Profissionais }    from '../pages/Profissionais/Profissionais';
import { RecuperarSenha }   from '../pages/RecuperarSenha/RecuperarSenha';
import { Relatorios }       from '../pages/Relatorios/Relatorios';
import { Resultados }       from '../pages/Resultados/Resultados';
import { Simulacao }        from '../pages/Simulacao/Simulacao';
import { TomadaDecisao }    from '../pages/TomadaDecisao/TomadaDecisao';
import { Triagens }         from '../pages/Triagens/Triagens';

function RotaProtegida({ children }: { children: ReactNode }) {
  return localStorage.getItem('gemeo_access_token') ? children : <Navigate to="/login" replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Landing page pública */}
      <Route path="/"                              element={<Home />} />

      {/* Autenticação */}
      <Route path="/login"                         element={<Login />} />
      <Route path="/cadastro"                      element={<Cadastro />} />
      <Route path="/recuperar-senha"               element={<RecuperarSenha />} />

      {/* Triagem principal */}
      <Route path="/dashboard"                     element={<RotaProtegida><Dashboard /></RotaProtegida>} />

      {/* Listagem e cadastro de pacientes */}
      <Route path="/pacientes"                     element={<RotaProtegida><Pacientes /></RotaProtegida>} />
      <Route path="/pacientes/novo"                element={<RotaProtegida><NovoPaciente /></RotaProtegida>} />

      {/* Perfil completo do paciente — :id é o ID do mock (ex: '2041') */}
      <Route path="/pacientes/:id"                 element={<RotaProtegida><DetalhesPaciente /></RotaProtegida>} />

      {/* Sub-páginas do perfil — cada uma recebe o :id via useParams */}
      <Route path="/pacientes/:id/anamnese"        element={<RotaProtegida><Anamnese /></RotaProtegida>} />
      <Route path="/pacientes/:id/resultados"      element={<RotaProtegida><Resultados /></RotaProtegida>} />
      <Route path="/pacientes/:id/historico"       element={<RotaProtegida><Historico /></RotaProtegida>} />
      <Route path="/pacientes/:id/exames"          element={<RotaProtegida><Exames /></RotaProtegida>} />
      <Route path="/pacientes/:id/simulacao"       element={<RotaProtegida><Simulacao /></RotaProtegida>} />
      <Route path="/pacientes/:id/tomada-decisao"  element={<RotaProtegida><TomadaDecisao /></RotaProtegida>} />

      <Route path="/ensaio-in-silico"              element={<Navigate to="/pacientes" replace />} />

      {/* Módulos de gestão */}
      <Route path="/alertas"                       element={<RotaProtegida><Alertas /></RotaProtegida>} />
      <Route path="/triagens"                      element={<RotaProtegida><Triagens /></RotaProtegida>} />   {/* alias do Dashboard */}
      <Route path="/consultas"                     element={<RotaProtegida><Consultas /></RotaProtegida>} />
      <Route path="/exames"                        element={<RotaProtegida><Exames /></RotaProtegida>} />
      <Route path="/relatorios"                    element={<RotaProtegida><Relatorios /></RotaProtegida>} />
      <Route path="/profissionais"                 element={<RotaProtegida><Profissionais /></RotaProtegida>} />
      <Route path="/configuracoes"                 element={<RotaProtegida><Configuracoes /></RotaProtegida>} />

      {/* Redirecionamentos de URLs legadas do protótipo anterior */}
      <Route path="/novopaciente"                  element={<Navigate to="/pacientes/novo" replace />} />
      <Route path="/dadospaciente/:id"             element={<Navigate to="/pacientes"     replace />} />

      {/* Fallback: qualquer rota desconhecida vai para a landing page */}
      <Route path="*"                              element={<Navigate to="/" replace />} />
    </Routes>
  );
}
