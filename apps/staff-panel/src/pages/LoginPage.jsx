import React from 'react';
import { useNavigate } from 'react-router-dom';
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
    <LoginForm
      portalTitle="Hospital Staff Panel"
      allowedRoleName="Hospital Staff (Reception, Pharmacy, Lab, Nurse)"
      portNumber={3004}
      onLogin={handleLogin}
      loading={submitting}
      error={error}
    />
  );
}

