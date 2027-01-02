import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createAuthClient } from "@neon/auth";
import "./neonOAuth.css";

const AUTH_BASE_URL =
  "https://ep-rough-cloud-bhrai870.neonauth.c-10.eu-central-1.aws.neon.tech/craftos/auth";

type PublicClient = {
  name?: string;
  client_name?: string;
  client_uri?: string;
  logo_uri?: string;
  redirect_uris?: string[];
  redirectUris?: string[];
};

function messageOf(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return fallback;
}

function isOAuthRequest(): boolean {
  const params = new URLSearchParams(window.location.search);
  return Boolean(params.get("sig") && params.get("ba_param"));
}

function requiresFreshSignIn(): boolean {
  const prompt = new URLSearchParams(window.location.search).get("prompt") ?? "";
  return prompt.split(/\s+/).some((value) => value === "login" || value === "create");
}

export default function NeonOAuthPages() {
  const auth = useMemo(() => createAuthClient(AUTH_BASE_URL), []);
  const isConsent = window.location.pathname.endsWith("/consent");
  const continued = useRef(false);
  const allowSignUp = import.meta.env.VITE_NEON_AUTH_ALLOW_SIGN_UP !== "false";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [client, setClient] = useState<PublicClient | null>(null);
  const [loadingClient, setLoadingClient] = useState(isConsent);

  useEffect(() => {
    let active = true;
    if (isConsent) {
      const params = new URLSearchParams(window.location.search);
      const clientId = params.get("client_id") ?? "";
      void (async () => {
        try {
          const session = await auth.getSession();
          if (!session.data?.user) {
            window.location.replace("/auth/sign-in" + window.location.search);
            return;
          }
          if (!clientId) throw new Error("The authorization request is missing its client ID.");
          const result = await auth.oauth2.publicClient({ query: { client_id: clientId } });
          if (result.error) throw new Error(result.error.message || "Could not load the requesting app.");
          if (active) setClient((result.data ?? null) as PublicClient | null);
        } catch (reason) {
          if (active) setError(messageOf(reason, "Could not load the consent request."));
        } finally {
          if (active) setLoadingClient(false);
        }
      })();
    } else if (isOAuthRequest() && !requiresFreshSignIn()) {
      void auth.getSession().then(async (result) => {
        if (result.data?.user && active && !continued.current) {
          continued.current = true;
          try {
            await auth.oauth2.continue({ selected: true });
          } catch (reason) {
            continued.current = false;
            if (active) setError(messageOf(reason, "This sign-in request expired. Return to ChatGPT and reconnect."));
          }
        }
      }).catch((reason) => {
        if (active) setError(messageOf(reason, "Could not check your sign-in session."));
      });
    }
    return () => {
      active = false;
    };
  }, [auth, isConsent]);

  async function submitCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (register) {
        const result = await auth.signUp.email({ email, password, name: name.trim() || email.split("@")[0] });
        if (result.error) throw new Error(result.error.message || "Account creation failed.");
        const session = await auth.getSession();
        if (session.data?.user && isOAuthRequest() && !requiresFreshSignIn() && !continued.current) {
          continued.current = true;
          await auth.oauth2.continue({ selected: true });
          return;
        }
        setNotice("Account created. You can now sign in.");
        setRegister(false);
      } else {
        const result = await auth.signIn.email({ email, password });
        if (result.error) throw new Error(result.error.message || "Sign-in failed.");
        if (result.data?.redirect) return;
        if (isOAuthRequest() && !requiresFreshSignIn() && !continued.current) {
          continued.current = true;
          await auth.oauth2.continue({ selected: true });
          return;
        }
        setNotice("Signed in. Return to ChatGPT to continue connecting CraftFish.");
      }
      setPassword("");
    } catch (reason) {
      continued.current = false;
      setError(messageOf(reason, "Authentication failed."));
    } finally {
      setBusy(false);
    }
  }

  async function decideConsent(accept: boolean) {
    setBusy(true);
    setError("");
    try {
      const result = await auth.oauth2.consent({ accept });
      if (result.error) throw new Error(result.error.message || "Could not submit your consent decision.");
    } catch (reason) {
      setError(messageOf(reason, "Could not submit your consent decision."));
      setBusy(false);
    }
  }

  if (isConsent) {
    const params = new URLSearchParams(window.location.search);
    const redirectUri = params.get("redirect_uri");
    const redirectUris = client?.redirect_uris ?? client?.redirectUris ?? (redirectUri ? [redirectUri] : []);
    const redirectHosts = redirectUris.map((uri) => {
      try { return new URL(uri).host; } catch { return uri; }
    });
    const scope = params.get("scope") || "openid profile email offline_access";
    const resource = params.get("resource") || "CraftFish private browser tools";
    const clientName = client?.client_name || client?.name || "An MCP application";
    let clientHost = "";
    try { clientHost = client?.client_uri ? new URL(client.client_uri).host : ""; } catch { clientHost = ""; }

    return (
      <main className="neon-auth-page">
        <section className="neon-auth-card" aria-labelledby="consent-title">
          <div className="neon-auth-mark">CRAFTOS</div>
          <p className="neon-auth-eyebrow">SECURE CONNECTION</p>
          <h1 id="consent-title">Allow access?</h1>
          {loadingClient ? <p className="neon-auth-muted">Checking the requesting application…</p> : (
            <>
              <p><strong>{clientName}</strong> is requesting access to your CraftFish connection.</p>
              {clientHost && <div className="neon-auth-detail"><span>Application host</span><strong>{clientHost}</strong></div>}
              <div className="neon-auth-detail">
                <span>Requested permissions</span>
                <strong>{scope}</strong>
              </div>
              <div className="neon-auth-detail">
                <span>Protected service</span>
                <strong>{resource}</strong>
              </div>
              <div className="neon-auth-detail">
                <span>Redirect destination</span>
                <strong>{redirectHosts.length ? redirectHosts.join(", ") : "Not supplied"}</strong>
              </div>
              {redirectHosts.length > 0 && redirectHosts.every((host) => /^(localhost|127\.0\.0\.1|\[?::1\]?)(:\d+)?$/i.test(host)) && (
                <p className="neon-auth-warning">This app redirects to a local address. Continue only if you initiated this connection in ChatGPT.</p>
              )}
              <p className="neon-auth-muted">Only approve this request if you started connecting CraftFish yourself. Your browser profile remains on the machine running CraftFish.</p>
              <div className="neon-auth-actions">
                <button className="neon-auth-secondary" disabled={busy} onClick={() => void decideConsent(false)}>Deny</button>
                <button className="neon-auth-primary" disabled={busy || !client} onClick={() => void decideConsent(true)}>{busy ? "Submitting…" : "Allow access"}</button>
              </div>
            </>
          )}
          {error && <p className="neon-auth-error" role="alert">{error}</p>}
        </section>
      </main>
    );
  }

  return (
    <main className="neon-auth-page">
      <section className="neon-auth-card" aria-labelledby="signin-title">
        <div className="neon-auth-mark">CRAFTOS</div>
        <p className="neon-auth-eyebrow">CRAFTFISH PRIVATE ACCESS</p>
        <h1 id="signin-title">{register ? "Create your access account" : "Sign in securely"}</h1>
        <p className="neon-auth-muted">This account authorizes ChatGPT to use the private CraftFish browser running on your own machine. Never share your password in chat.</p>
        <form onSubmit={submitCredentials} className="neon-auth-form">
          {register && <label>Display name<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" /></label>}
          <label>Email address<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
          <label>Password<input type="password" autoComplete={register ? "new-password" : "current-password"} minLength={register ? 10 : 1} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 10 characters" /></label>
          <button className="neon-auth-primary" type="submit" disabled={busy}>{busy ? "Please wait…" : register ? "Create account" : "Sign in"}</button>
        </form>
        {allowSignUp && <button className="neon-auth-link" type="button" onClick={() => { setRegister((value) => !value); setError(""); setNotice(""); }}>
          {register ? "Already have an account? Sign in" : "First time here? Create an access account"}
        </button>}
        {notice && <p className="neon-auth-success" role="status">{notice}</p>}
        {error && <p className="neon-auth-error" role="alert">{error}</p>}
      </section>
    </main>
  );
}
