import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Input, Select } from '../../components/Input/Input';
import { AuthLayout } from '../../layouts/AuthLayout/AuthLayout';
import { registerProfessional } from '../../utils/authApi';

const CRM_MAX_LENGTH = 14;
const CRM_DIGITS_MAX_LENGTH = 7;
const CRM_PATTERN = '^(CRM[- /]?)?[A-Za-z]{2}[- /]?\\d{1,7}$';
const CRM_REGEX = /^(CRM[- /]?)?[A-Z]{2}[- /]?\d{1,7}$/i;
const CRM_ERROR_MESSAGE = 'O CRM pode estar mal escrito. Use UF e número, como CRM-PE 123456.';

function formatarCrm(valor: string) {
  const limpo = valor
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/^CRM/, '');
  const uf = limpo.replace(/[^A-Z]/g, '').slice(0, 2);
  const numeros = limpo.replace(/[^0-9]/g, '').slice(0, CRM_DIGITS_MAX_LENGTH);

  if (!uf && !numeros) return '';
  if (uf.length < 2) return `CRM-${uf}`;
  return numeros ? `CRM-${uf} ${numeros}` : `CRM-${uf}`;
}

export function Cadastro() {
  const navigate = useNavigate();
  const [nome, setNome] = useState('');
  const [crm, setCrm] = useState('');
  const [especialidade, setEspecialidade] = useState('');
  const [hospital, setHospital] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [codigoAcesso, setCodigoAcesso] = useState('');
  const [erro, setErro] = useState('');
  const [erroCrm, setErroCrm] = useState('');
  const [carregando, setCarregando] = useState(false);

  function atualizarCrm(valor: string) {
    const proximoCrm = formatarCrm(valor);
    setCrm(proximoCrm);
    if (erroCrm && CRM_REGEX.test(proximoCrm.trim())) setErroCrm('');
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErro('');
    setErroCrm('');

    if (!CRM_REGEX.test(crm.trim())) {
      setErroCrm(CRM_ERROR_MESSAGE);
      return;
    }

    setCarregando(true);

    try {
      await registerProfessional({
        name: nome.trim(),
        email,
        password: senha,
        crm: crm.trim().toUpperCase(),
        specialty: especialidade,
        institution: hospital.trim() || undefined,
        inviteCode: codigoAcesso.trim() || undefined
      });
      navigate('/dashboard');
    } catch (error) {
      const mensagem = error instanceof Error ? error.message : 'Não foi possível criar a conta.';
      if (mensagem.toLowerCase().includes('crm')) setErroCrm(mensagem);
      else setErro(mensagem);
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
            <Input
              label="CRM"
              placeholder="CRM-PE 123456"
              value={crm}
              onChange={(event) => {
                event.currentTarget.setCustomValidity('');
                atualizarCrm(event.target.value);
              }}
              onInvalid={(event) => {
                event.currentTarget.setCustomValidity(CRM_ERROR_MESSAGE);
                setErroCrm(CRM_ERROR_MESSAGE);
              }}
              maxLength={CRM_MAX_LENGTH}
              inputMode="text"
              pattern={CRM_PATTERN}
              title="Digite UF e número. O sistema formata automaticamente, como CRM-PE 123456."
              error={erroCrm}
              required
            />
            <Select label="Especialidade" value={especialidade} onChange={(event) => setEspecialidade(event.target.value)} required>
              <option value="" disabled>Selecione</option>
              <option>Oncologia Clínica</option>
              <option>Radiologia</option>
              <option>Patologia</option>
            </Select>
          </div>
          <Input label="Hospital / instituição" placeholder="Hospital das Clínicas" value={hospital} onChange={(event) => setHospital(event.target.value)} />
          <Input label="E-mail institucional" type="email" placeholder="dr@hospital.br" value={email} onChange={(event) => setEmail(event.target.value)} required />
          <Input label="Senha" type="password" placeholder="Mínimo 8 caracteres" minLength={8} value={senha} onChange={(event) => setSenha(event.target.value)} required />
          <Input label="Código de acesso do piloto" type="password" placeholder="Fornecido pela equipe OncoNexo" value={codigoAcesso} onChange={(event) => setCodigoAcesso(event.target.value)} />
          {erro ? <p className="campo__erro">{erro}</p> : null}
          <Button type="submit" disabled={carregando}>{carregando ? 'Criando...' : 'Criar conta'}</Button>
        </form>
      </section>
    </AuthLayout>
  );
}
