import React from 'react';
import { useNavigate } from 'react-router-dom'; // Hook para navegação
import '../css/login.css'; 

const Login: React.FC = () => {
  const navigate = useNavigate(); // Inicializa a função de navegação

  return (
    <div className="login-wrapper">
      <div className="login-logo">
        Gêmeo <span className="red-text">Digital</span>
      </div>

      <div className="login-card">
        <div className="tabs-container">
          {/* Aba ativa */}
          <button className="tab active">Entrar</button>
          
          {/* Botão Cadastrar com evento de clique para redirecionar */}
          <button 
            className="tab inactive" 
            onClick={() => navigate('/cadastro')}
          >
            Cadastrar
          </button>
        </div>

        <form className="login-form">
          <div className="input-group">
            <label htmlFor="user">E-mail / CRM</label>
            <input type="text" id="user" placeholder="exemplo@hospital.br" />
          </div>

          <div className="input-group">
            <label htmlFor="password">Senha</label>
            <input type="password" id="password" placeholder="Mínimo 8 caracteres" />
          </div>

          <div className="form-options">
            <label className="checkbox-label">
              <input type="checkbox" /> Manter conectado
            </label>
            <a href="#" className="forgot-link">Esqueci a senha</a>
          </div>

          <button type="submit" className="btn-primary">Acessar Plataforma</button>
        </form>

        <div className="divider"><span>ou</span></div>

        <button className="btn-outline">Conta Hospitalar (SSO)</button>
      </div>
    </div>
  );
};

export default Login;