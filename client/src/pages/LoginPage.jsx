import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const GOOGLE_CLIENT_ID = '61011988353-lek94b927i0u0hvcfbecvlafg02vjdj5.apps.googleusercontent.com';

export default function LoginPage() {
  const { isAuthenticated, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const googleBtnRef = useRef(null);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  // Initialize Google Sign-In
  useEffect(() => {
    if (isAuthenticated) return;

    const initGoogle = () => {
      if (!window.google?.accounts?.id) {
        setTimeout(initGoogle, 500);
        return;
      }

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleResponse,
        auto_select: false,
        cancel_on_tap_outside: true,
      });

      if (googleBtnRef.current) {
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
          shape: 'rectangular',
          logo_alignment: 'left',
          width: '300',
        });
      }
    };

    initGoogle();
  }, [isAuthenticated]);

  const handleGoogleResponse = async (response) => {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle(response.credential);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg = err.response?.data?.error || 'Gagal masuk dengan Google.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  if (isAuthenticated) return null;

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-header">
          <h1>📦 Manajer Inventaris</h1>
          <p>Sistem Internal Perusahaan</p>
        </div>

        <div className="google-login-section">
          {error && <div className="alert alert-error">{error}</div>}

          {loading ? (
            <div className="google-loading">Memproses login...</div>
          ) : (
            <>
              <p className="google-hint">Masuk menggunakan akun Google</p>
              <div ref={googleBtnRef} className="google-btn-wrapper"></div>
              <p className="google-note">
                ⚠️ Hanya email yang telah diizinkan admin yang dapat mengakses sistem ini.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
