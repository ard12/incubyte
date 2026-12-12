import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { AccountForm } from './AccountForm.tsx';
import { Dashboard } from './Dashboard.tsx';
import './style.css';

function App() {
  const [email, setEmail] = useState('');
  const [route, setRoute] = useState(location.hash);
  const [token, setToken] = useState(() => sessionStorage.getItem('booking-session'));
  useEffect(() => {
    const navigate = () => setRoute(location.hash);
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);

  function loggedIn(newToken: string) {
    sessionStorage.setItem('booking-session', newToken);
    setToken(newToken);
    location.hash = 'dashboard';
  }

  function sessionExpired() {
    sessionStorage.removeItem('booking-session');
    setToken(null);
    location.hash = 'login';
  }

  if (route === '#dashboard' && token)
    return <Dashboard token={token} onExpired={sessionExpired} />;
  if (route === '#login' || route === '#dashboard')
    return (
      <AccountForm
        key="login"
        mode="login"
        onLogin={loggedIn}
        onNavigate={setRoute}
        email={email}
        onRegistered={setEmail}
      />
    );
  return (
    <AccountForm
      key="register"
      mode="register"
      onNavigate={setRoute}
      email={email}
      onRegistered={setEmail}
    />
  );
}

createRoot(document.getElementById('root')!).render(<App />);
