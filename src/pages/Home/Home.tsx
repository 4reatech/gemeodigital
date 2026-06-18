import { Link } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import './Home.css';

/* PÃ¡gina inicial (landing page) â€” apresentaÃ§Ã£o da plataforma */
export function Home() {
  return (
    <main className="home-pagina">
      {/* Barra de navegaÃ§Ã£o da landing page */}
      <header className="home-nav">
        <Link className="home-nav__marca" to="/">
          <svg className="home-nav__marca-icone" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="30" fill="none" stroke="var(--color-primary)" strokeWidth="2" opacity="0.8"/>
            <circle cx="32" cy="32" r="22" fill="none" stroke="var(--color-primary)" strokeWidth="1.5" opacity="0.4"/>
            <path d="M32 14 C36 14 38 16 38 19 C38 21 37 23 35 24 C37 25 38 27 38 29 C38 33 36 35 32 35 C28 35 26 33 26 29 C26 27 27 25 29 24 C27 23 26 21 26 19 C26 16 28 14 32 14Z" fill="var(--color-primary)" opacity="0.9"/>
            <rect x="20" y="38" width="24" height="4" rx="2" fill="var(--color-primary)"/>
            <rect x="24" y="42" width="16" height="8" rx="2" fill="var(--color-primary)"/>
            <rect x="22" y="50" width="8" height="6" rx="2" fill="var(--color-primary)"/>
            <rect x="34" y="50" width="8" height="6" rx="2" fill="var(--color-primary)"/>
            <rect x="30" y="22" width="4" height="12" rx="2" fill="#ffffff"/>
            <rect x="26" y="26" width="12" height="4" rx="2" fill="#ffffff"/>
          </svg>
          Onconexo
        </Link>
        <nav>
          <Link to="/login">Login</Link>
          <Link className="home-nav__cta" to="/cadastro">Cadastre-se</Link>
        </nav>
      </header>

      {/* Seção hero: título, descrição e representação computacional do paciente */}
      <section className="home-hero">
        <div className="home-hero__conteudo">
          <p className="pagina__rotulo-superior">Imunoterapia oncolÃ³gica personalizada</p>
          <h1>Onconexo<br />OncolÃ³gico</h1>
          <p>
            Modelo individual para monitoramento contÃ­nuo, simulaÃ§Ã£o in silico e apoio Ã  decisÃ£o clÃ­nica em pacientes
            tratados com imunoterapia.
          </p>
          <div className="home-hero__acoes">
            <Link to="/login"><Button>Acessar plataforma</Button></Link>
          </div>
        </div>

        {/* Representação visual da plataforma */}
        <div className="gemeo-digital" aria-label="Modelo computacional do paciente no Onconexo">
          <div className="gemeo-digital__anel gemeo-digital__anel--um" />
          <div className="gemeo-digital__anel gemeo-digital__anel--dois" />
          <div className="gemeo-digital__cabeca" aria-hidden="true">
            <span className="gemeo-digital__sensor gemeo-digital__sensor--um" />
            <span className="gemeo-digital__sensor gemeo-digital__sensor--dois" />
          </div>
          <div className="gemeo-digital__corpo">
            <div className="gemeo-digital__nucleo">IA</div>
            <i className="gemeo-digital__linha gemeo-digital__linha--um" />
            <i className="gemeo-digital__linha gemeo-digital__linha--dois" />
            <i className="gemeo-digital__linha gemeo-digital__linha--tres" />
          </div>
          <div className="gemeo-digital__sombra" />
        </div>
      </section>
    </main>
  );
}


