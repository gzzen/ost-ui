/**
 * Bearer API key authentication gate shown when no key is stored (F0.5).
 *
 * Verifies the user-supplied `name:secret` key against the target endpoint
 * before committing credentials to `AppContext` (`localStorage`).
 */
import { useState, type FormEvent } from 'react';
import { KeyRound, ArrowRight, ExternalLink } from 'lucide-react';
import { createApiClient } from '../api/client';
import { useApp } from '../context/AppContext';
import { ErrorBanner } from './ui';

/** Derives the OpenScientist web origin from `apiUrl` for the Settings link. */
function deriveSettingsOrigin(apiUrl: string): string {
  const trimmed = apiUrl.trim();
  if (!trimmed || trimmed.startsWith('/')) return 'http://localhost:8080';
  try {
    return new URL(trimmed).origin;
  } catch {
    return 'http://localhost:8080';
  }
}

/** Login card prompting for an OpenScientist Bearer API key and optional base URL override. */
export function AuthGate() {
  const { baseUrl, setApiKey, setBaseUrl, checkHealth } = useApp();
  const [keyInput, setKeyInput] = useState('');
  const [urlInput, setUrlInput] = useState(baseUrl);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const settingsOrigin = deriveSettingsOrigin(urlInput);

  const handleConnect = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedKey = keyInput.trim();
    const cleanedUrl = urlInput.trim() || '/api/v1';
    if (!cleanedKey) {
      setError('Enter an API key in name:secret format.');
      return;
    }

    setTesting(true);
    setError(null);
    try {
      // Probe an authenticated lightweight endpoint with a temporary client so
      // invalid credentials are never persisted into AppContext / localStorage.
      const testClient = createApiClient({ baseUrl: cleanedUrl, apiKey: cleanedKey });
      await testClient.listJobs({ limit: 1 });
      setBaseUrl(cleanedUrl);
      setApiKey(cleanedKey);
      void checkHealth();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="auth-gate">
      <div className="card card-pad stack">
        <div>
          <div className="row gap-sm" style={{ marginBottom: 8 }}>
            <KeyRound size={16} />
            <h1 className="m-0" style={{ fontSize: 17, fontWeight: 600 }}>
              Connect to OpenScientist
            </h1>
          </div>
          <p className="muted text-sm m-0">
            Authenticate with a Bearer API key (<span className="mono">name:secret</span>). You can
            generate one in OpenScientist under{' '}
            <a
              href={settingsOrigin}
              target="_blank"
              rel="noreferrer"
              style={{ textDecoration: 'underline', textUnderlineOffset: 2 }}
            >
              Settings → API Keys <ExternalLink size={11} style={{ verticalAlign: 'middle' }} />
            </a>
            .
          </p>
        </div>

        <ErrorBanner message={error} onDismiss={() => setError(null)} />

        <form onSubmit={handleConnect} className="stack">
          <label className="field">
            <span className="field-label">API Key</span>
            <input
              type="password"
              className="input mono"
              placeholder="my-key:0123456789abcdef..."
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              autoFocus
            />
          </label>

          <div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ paddingLeft: 0 }}
              onClick={() => setShowAdvanced((v) => !v)}
            >
              {showAdvanced ? 'Hide' : 'Configure'} API endpoint ({urlInput})
            </button>
            {showAdvanced && (
              <div style={{ marginTop: 8 }}>
                <label className="field">
                  <span className="field-label">
                    API Base URL
                    <span className="field-hint">
                      Default /api/v1 proxies to http://localhost:8080/api/v1
                    </span>
                  </span>
                  <input
                    type="text"
                    className="input mono"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="/api/v1"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="row-between" style={{ marginTop: 4 }}>
            <span className="text-xs subtle">Stored locally in your browser only.</span>
            <button type="submit" className="btn btn-primary" disabled={testing}>
              {testing ? 'Verifying…' : 'Connect'}
              <ArrowRight size={14} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
