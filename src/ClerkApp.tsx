import { useEffect, useState } from 'react';
import { ClerkProvider, SignIn, SignUp, useAuth } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { Redirect, Route, Router as WouterRouter, Switch, useLocation } from 'wouter';
import App from './App';
import Auth from './pages/Auth';

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const clerkPublishableKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const hasConfiguredClerkKey = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

function stripBase(path: string) {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || '/'
    : path;
}

const appearance = {
  theme: shadcn,
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/nexora.svg`,
  },
  variables: {
    colorPrimary: '#13c8f4',
    colorForeground: '#f4f7ff',
    colorMutedForeground: '#aab5cf',
    colorDanger: '#fb7185',
    colorBackground: '#080b14',
    colorInput: '#111827',
    colorInputForeground: '#f4f7ff',
    colorNeutral: '#f4f7ff',
    fontFamily: 'Plus Jakarta Sans, sans-serif',
    borderRadius: '1rem',
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox: '!bg-[#080B14] !border !border-[#25324b] !shadow-2xl w-[440px] max-w-full overflow-hidden',
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: '!text-white',
    headerSubtitle: '!text-slate-300',
    socialButtonsBlockButtonText: '!text-white',
    formFieldLabel: '!text-slate-200',
    footerActionLink: '!text-cyan-300',
    footerActionText: '!text-slate-300',
    dividerText: '!text-slate-400',
    identityPreviewEditButton: '!text-cyan-300',
    formFieldSuccessText: '!text-emerald-300',
    alertText: '!text-rose-100',
    logoBox: 'rounded-xl overflow-hidden',
    logoImage: 'object-contain',
    socialButtonsBlockButton: '!border !border-slate-700 !bg-slate-900 hover:!bg-slate-800',
    formButtonPrimary: '!bg-gradient-to-r from-cyan-400 to-violet-500 !text-white',
    formFieldInput: '!bg-[#111827] !text-white !border-slate-700 placeholder:!text-slate-400',
    footerAction: '!border-t !border-slate-800',
    dividerLine: '!bg-slate-700',
    alert: '!border !border-rose-500/30 !bg-rose-950/40',
    otpCodeFieldInput: '!bg-[#111827] !text-white !border-slate-700',
    formFieldRow: 'text-left',
    main: '!bg-transparent',
  },
};

function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-nexora px-4 py-8">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-nexora px-4 py-8">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
    </div>
  );
}

function HomeRedirect() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-900 text-sm text-ink-200" role="status">
        Chargement…
      </div>
    );
  }

  return isSignedIn ? <Redirect to="/user-portal" /> : <Auth />;
}

function UserPortal() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  if (!isLoaded) return <div role="status" className="p-8 text-white">Chargement…</div>;
  return isSignedIn ? <App key={userId} /> : <Redirect to="/" />;
}

function ClerkRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPublishableKey}
      proxyUrl={clerkProxyUrl}
      appearance={appearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      signInFallbackRedirectUrl={`${basePath}/user-portal`}
      signUpFallbackRedirectUrl={`${basePath}/user-portal`}
      routerPush={(path) => setLocation(stripBase(path))}
      routerReplace={(path) => setLocation(stripBase(path), { replace: true })}
      localization={{
        signIn: { start: { title: 'Bon retour', subtitle: 'Connectez-vous à votre compte NEXORA' } },
        signUp: { start: { title: 'Créer un compte', subtitle: 'Rejoignez la communauté NEXORA' } },
      }}
    >
      <Switch>
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/sign-up/*?" component={SignUpPage} />
        <Route path="/" component={HomeRedirect} />
        <Route path="/user-portal/*?" component={UserPortal} />
        <Route component={() => <Redirect to="/" />} />
      </Switch>
    </ClerkProvider>
  );
}

function ClerkReadinessGate() {
  const [authReady, setAuthReady] = useState(false);
  const [retry, setRetry] = useState(0);
  const [message, setMessage] = useState('Vérification de la configuration de connexion…');

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/auth/status', { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        const result = await response.json().catch(() => null) as { configured?: boolean } | null;
        if (!response.ok || result?.configured !== true) {
          setMessage('La connexion Clerk n’est pas configurée côté serveur. Reconnectez Clerk dans Replit pour réactiver les comptes et les pages privées.');
          setAuthReady(false);
          return;
        }
        setAuthReady(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setMessage('La configuration de connexion n’a pas pu être vérifiée. Réessayez quand le serveur sera disponible.');
          setAuthReady(false);
        }
      });
    return () => controller.abort();
  }, [retry]);

  return authReady
    ? <ClerkRoutes />
    : <Auth previewMode previewMessage={message} onRetry={() => setRetry(value => value + 1)} />;
}

export default function ClerkApp() {
  if (!hasConfiguredClerkKey || !clerkPublishableKey) {
    return <Auth
      previewMode
      previewMessage="La clé publique Clerk est absente. L’aperçu reste public; reconnectez Clerk dans Replit pour permettre les inscriptions et les connexions."
      onRetry={() => window.location.reload()}
    />;
  }

  return (
    <WouterRouter base={basePath}>
      <ClerkReadinessGate />
    </WouterRouter>
  );
}
