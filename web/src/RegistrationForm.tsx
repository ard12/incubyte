import { useState, type FormEvent } from 'react';

export function RegistrationForm() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setMessage('');
    setError('');
    setPending(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fields.get('email'), password: fields.get('password') }),
      });
      if (response.status === 201) {
        form.reset();
        setMessage('Account created.');
      } else {
        const details = await response.json().catch(() => ({}));
        setError(details.error ?? 'Registration failed. Please try again.');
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
          <h1 id="title" className="mb-8 font-serif text-4xl tracking-tight">Create an account</h1>
          <form onSubmit={register} className="grid gap-5">
            <label className="grid gap-2 font-medium">
              Email
              <input name="email" type="email" autoComplete="email" maxLength={254} required />
            </label>
            <label className="grid gap-2 font-medium">
              Password
              <input name="password" type="password" autoComplete="new-password" minLength={8} aria-describedby="password-hint" required />
              <span id="password-hint" className="text-sm font-normal text-[#526256]">Use at least 8 characters.</span>
            </label>
            <button disabled={pending} className="mt-2 rounded-md bg-[#214d39] px-5 py-3 font-semibold text-white hover:bg-[#173c2b] disabled:opacity-60">
              {pending ? 'Creating account…' : 'Create account'}
            </button>
          </form>
          <p role="status" className="font-medium empty:hidden mt-5">{message}</p>
          {error && <p role="alert" className="mt-5 text-[#8c3026]">{error}</p>}
        </div>
      </section>
    </main>
  );
}
