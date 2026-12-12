import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Brand } from './Programme.tsx';

type Props = ({ mode: 'register' } | { mode: 'login'; onLogin: (token: string) => void }) & {
  onNavigate: (route: string) => void;
  email: string;
  onRegistered: (email: string) => void;
};

export function AccountForm(props: Props) {
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const next = useRef<HTMLAnchorElement>(null);
  const initial = useRef<HTMLInputElement>(null);
  const registering = props.mode === 'register';
  useLayoutEffect(() => {
    if (success) next.current?.focus();
    else if (!registering) initial.current?.focus({ preventScroll: true });
  }, [success, registering]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setError('');
    setPending(true);
    try {
      const response = await fetch('/api/auth/' + props.mode, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fields.get('email'), password: fields.get('password') }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? 'Please try again.');
      if (props.mode === 'login') props.onLogin(result.token);
      else {
        props.onRegistered(String(fields.get('email')).trim());
        setSuccess(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reach the booking service.');
    } finally {
      setPending(false);
    }
  }
  const link = (
    <a
      ref={next}
      href={registering ? '#login' : '#register'}
      onClick={(event) => {
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey)
          props.onNavigate(event.currentTarget.hash);
      }}
    >
      {registering ? 'Log in' : 'Create an account'}
    </a>
  );
  return (
    <div className="frame">
      <header className="masthead">
        <Brand />
      </header>
      <main className="auth-layout">
        <section className="auth-copy" aria-labelledby="auth-heading">
          <h1 id="auth-heading">{registering ? 'Create an account' : 'Log in'}</h1>
          {success ? (
            <>
              <p role="status">Account created.</p>
              <p className="auth-next">Continue with {props.email}.</p>
              {link}
            </>
          ) : (
            <>
              <form onSubmit={submit} className="auth-form">
                <label>
                  Email
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    maxLength={254}
                    required
                    defaultValue={props.email}
                    ref={!props.email ? initial : undefined}
                  />
                </label>
                <label>
                  Password
                  <input
                    type="password"
                    name="password"
                    autoComplete={registering ? 'new-password' : 'current-password'}
                    minLength={registering ? 8 : undefined}
                    required
                    aria-describedby={registering ? 'password-hint' : undefined}
                    ref={props.email ? initial : undefined}
                  />
                </label>
                {registering && <small id="password-hint">Use at least 8 characters.</small>}
                {error && <p role="alert">{error}</p>}
                <button className="primary" disabled={pending}>
                  {registering ? 'Create account' : 'Log in'}
                </button>
              </form>
              <p className="auth-switch">
                {registering ? 'Already registered?' : 'New to Box Office?'} {link}
              </p>
            </>
          )}
        </section>
        <div className="auth-art" aria-hidden="true">
          <img alt="" src="/art/strings.webp" width="960" height="640" />
        </div>
      </main>
    </div>
  );
}
