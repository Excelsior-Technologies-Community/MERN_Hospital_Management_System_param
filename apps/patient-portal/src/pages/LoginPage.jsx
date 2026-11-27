import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { LoginForm } from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { login, error, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleLogin = async (email, password) => {
    setSubmitting(true);
    const result = await login(email, password);
    setSubmitting(false);
    if (result.success) {
      navigate('/', { replace: true });
    }
  };

  return (
    <div className="relative">
      <LoginForm
        portalTitle="Patient Website & Portal"
        allowedRoleName="Registered Patient"
        portNumber={3000}
        onLogin={handleLogin}
        loading={submitting}
        error={error}
      />
      <div className="fixed bottom-6 inset-x-0 text-center text-sm text-slate-600 z-10">
        <span>First time patient? </span>
        <Link
          to="/register"
          className="text-primary font-semibold hover:text-primary-700 transition-colors"
        >
          Register for Online Access →
        </Link>
      </div>
    </div>
  );
}
