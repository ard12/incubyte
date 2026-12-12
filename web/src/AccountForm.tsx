import { useState, type FormEvent } from 'react';

type Props = ({ mode: 'register' } | { mode: 'login'; onLogin: (token: string) => void }) & {
  onNavigate: (route: string) => void;
};

export function AccountForm(props: Props) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const registering = props.mode === 'register';
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setMessage('');
    setError('');
    setPending(true);
    try {
      const response = await fetch(`/api/auth/${props.mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fields.get('email'), password: fields.get('password') }),
      });
      if (props.mode === 'login' && response.ok) {
        const { token } = await response.json();
        props.onLogin(token);
      } else if (registering && response.status === 201) {
        form.reset();
        setMessage('Account created.');
      } else {
        const details = await response.json().catch(() => ({}));
        setError(details.error ?? 'Please try again.');
      }
    } catch {
      setError('Could not reach the booking service. Please try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-svh place-items-center bg-[#e9eee7] p-5 text-[#172d24]">
      <section aria-labelledby="title" className="w-full max-w-md overflow-hidden rounded-xl border border-[#bfccbf] bg-[#fffdf4] shadow-lg">
        <header className="flex items-center gap-3 border-b border-dashed border-[#a5afa4] px-8 py-5 font-semibold">
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-[#d3ec6a]">↗</span>
          Event Ticket Booking
        </header>
        <div className="p-8 sm:p-10">
          <h1 id="title" className="mb-8 font-serif text-4xl tracking-tight">{registering ? 'Create an account' : 'Log in'}</h1>
          <form onSubmit={submit} className="grid gap-5">
            <label className="grid gap-2 font-medium">
              Email
              <input name="email" type="email" autoComplete="email" maxLength={254} required />
            </label>
            <label className="grid gap-2 font-medium">
              Password
              <input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'}
                minLength={registering ? 8 : undefined} aria-describedby={registering ? 'password-hint' : undefined} required />
              {registering && <span id="password-hint" className="text-sm font-normal text-[#526256]">Use at least 8 characters.</span>}
            </label>
            <button disabled={pending} className="mt-2 rounded-md bg-[#214d39] px-5 py-3 font-semibold text-white hover:bg-[#173c2b] disabled:opacity-60">
              {registering ? 'Create account' : 'Log in'}
            </button>
          </form>
          <p role="status" className="font-medium empty:hidden mt-5">{message}</p>
          {error && <p role="alert" className="mt-5 text-[#8c3026]">{error}</p>}
          <a className="mt-6 inline-block font-medium underline underline-offset-4" href={registering ? '#login' : '#register'}
            onClick={event => {
              if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                props.onNavigate(event.currentTarget.hash);
              }
            }}>
            {registering ? 'Log in' : 'Create an account'}
          </a>
        </div>
      </section>
    </main>
  );
}
