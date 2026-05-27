import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Input, Select } from '../../components/Input/Input';
import { AuthLayout } from '../../layouts/AuthLayout/AuthLayout';
import { registerProfessional } from '../../utils/authApi';

export function Cadastro() {
  const navigate = useNavigate();
  const [nome, setNome] = useState('');
  const [crm, setCrm] = useState('');
  const [especialidade, setEspecialidade] = useState('');
  const [hospital, setHospital] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErro('');
    setCarregando(true);

    try {
      await registerProfessional({
        name: nome,
        email,
        password: senha,
        crm,
        specialty: especialidade || hospital
      });
      navigate('/dashboard');
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel criar a conta.');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <AuthLayout>
      <section className="cartao-autenticacao">
        <div className="abas-autenticacao">
          <Link to="/login">Entrar</Link>
          <Link className="esta-ativo" to="/cadastro">Cadastrar</Link>
        </div>
        <form className="pagina" onSubmit={handleSubmit}>
          <Input label="Nome completo" placeholder="Ex: Dra. Julia Silva" value={nome} onChange={(event) => setNome(event.target.value)} required />
          <div className="grade-formulario">
            <Input label="CRM" placeholder="SP-123456" value={crm} onChange={(event) => setCrm(event.target.value)} required />
            <Select label="Especialidade" value={especialidade} onChange={(event) => setEspecialidade(event.target.value)} required>
              <option value="" disabled>Selecione</option>
              <option>Oncologia Clinica</option>
              <option>Radiologia</option>
              <option>Patologia</option>
            </Select>
          </div>
          <Input label="Hospital / instituicao" placeholder="Hospital das Clinicas" value={hospital} onChange={(event) => setHospital(event.target.value)} />
          <Input label="E-mail institucional" type="email" placeholder="dr@hospital.br" value={email} onChange={(event) => setEmail(event.target.value)} required />
          <Input label="Senha" type="password" placeholder="Minimo 8 caracteres" minLength={8} value={senha} onChange={(event) => setSenha(event.target.value)} required error={erro} />
          <Button type="submit" disabled={carregando}>{carregando ? 'Criando...' : 'Criar conta'}</Button>
        </form>
      </section>
    </AuthLayout>
  );
}
