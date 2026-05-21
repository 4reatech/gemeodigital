import React from 'react';
import { useNavigate } from 'react-router-dom';
import '../css/cadastro.css'; 

const Cadastro: React.FC = () => {
  const navigate = useNavigate();

  // FUNÇÃO DE SUBMISSÃO
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault(); // Impede o recarregamento da página
    
    // Aqui no futuro você adicionará a lógica para salvar no Banco de Dados
    console.log("Conta criada com sucesso!");

    // Redireciona para o Dashboard
    navigate('/dashboard');
  };

  return (
    <div className="cadastro-page">
      <div className="cadastro-logo">
        Gêmeo <span className="text-red">Digital</span>
      </div>

      <div className="cadastro-card">
        {/* SELETOR DE ABAS */}
        <div className="tabs">
          <button className="tab-btn inactive" onClick={() => navigate('/login')}>
            Entrar
          </button>
          <button className="tab-btn active">
            Cadastrar
          </button>
        </div>

        {/* ADICIONADO: onSubmit chamando a função handleSubmit */}
        <form className="cadastro-form" onSubmit={handleSubmit}>
          
          <div className="form-group">
            <label htmlFor="name">Nome Completo</label>
            <input type="text" id="name" placeholder="Ex: Dr. João Silva" required />
          </div>

          <div className="form-row">
            <div className="form-group flex-1">
              <label htmlFor="crm">CRM</label>
              <input type="text" id="crm" placeholder="SP-123456" required />
            </div>
            <div className="form-group flex-1">
              <label htmlFor="specialty">Especialidade</label>
              <select id="specialty" defaultValue="" required>
                <option value="" disabled>Selecione</option>
                <option value="oncologia">Oncologia</option>
                <option value="radiologia">Radiologia</option>
                <option value="cirurgia">Cirurgia Geral</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="hospital">Hospital / Instituição</label>
            <input type="text" id="hospital" placeholder="Hospital das Clínicas" />
          </div>

          <div className="form-group">
            <label htmlFor="email">E-mail Institucional</label>
            <input type="email" id="email" placeholder="dr@hospital.br" required />
          </div>

          <div className="form-group">
            <label htmlFor="password">Senha</label>
            <input type="password" id="password" placeholder="Mínimo 8 caracteres" required />
          </div>

          {/* O botão do tipo submit ativa o onSubmit do formulário */}
          <button type="submit" className="submit-btn">Criar Conta</button>
        </form>
      </div>
    </div>
  );
};

export default Cadastro;