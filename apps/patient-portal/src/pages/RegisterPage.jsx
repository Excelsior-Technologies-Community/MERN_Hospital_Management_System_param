import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { LightButton, AppCard } from '@hms/shared-ui';
import { isValidEmail } from '@hms/shared-utils';
import { useAuth } from '../context/AuthContext.jsx';

export default function RegisterPage() {
  const { apiUrl, setAuthSession } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    hospitalId: '',
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    dateOfBirth: '',
    gender: 'MALE',
    bloodGroup: 'UNKNOWN',
    address: '',
    postalCode: '',
    emergencyContactName: '',
    emergencyContactRelation: '',
    emergencyContactPhone: '',
  });

  const [hospitals, setHospitals] = useState([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    async function loadMeta() {
      try {
        setLoadingMeta(true);
        const res = await fetch(`${apiUrl}/patients/meta`);
        const data = await res.json();
        if (data.success && data.data?.hospitals) {
          setHospitals(data.data.hospitals);
          if (data.data.hospitals.length > 0) {
            setFormData((prev) => ({ ...prev, hospitalId: data.data.hospitals[0].id }));
          }
        }
      } catch (err) {
        console.error('Failed to load registration metadata:', err);
      } finally {
        setLoadingMeta(false);
      }
    }
    loadMeta();
  }, [apiUrl]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const errors = {};
    if (!formData.hospitalId) errors.hospitalId = 'Please select a hospital';
    if (!formData.firstName.trim()) errors.firstName = 'First name is required';
    if (!formData.lastName.trim()) errors.lastName = 'Last name is required';
    if (!formData.email.trim()) {
      errors.email = 'Email address is required';
    } else if (!isValidEmail(formData.email.trim())) {
      errors.email = 'Invalid email address format';
    }
    if (!formData.password) {
      errors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      errors.password = 'Password must be at least 8 characters long';
    }
    if (!formData.phone.trim()) errors.phone = 'Phone number is required';
    if (!formData.dateOfBirth) errors.dateOfBirth = 'Date of birth is required';

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      setSubmitting(true);
      setApiError(null);

      const res = await fetch(`${apiUrl}/patients/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Registration failed');
      }

      // Automatically authenticate with signed JWT session
      if (data.token && data.user) {
        setAuthSession(data.token, data.user);
        navigate('/');
      } else {
        navigate('/login');
      }
    } catch (err) {
      console.error('Registration error:', err);
      setApiError(err.message || 'Failed to complete registration');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="max-w-xl w-full">
        <AppCard>
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 inline-flex items-center justify-center text-2xl mb-3 shadow-sm">
              🏥
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 m-0">
              Patient Portal Self-Registration
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1.5 mb-0">
              Create your online patient account to access medical records and appointments.
            </p>
          </div>

          {apiError && (
            <div className="bg-red-50 border border-red-200 text-red-800 p-3 rounded-md text-xs sm:text-sm mb-5 leading-relaxed">
              ⚠️ {apiError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Hospital Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Select Healthcare Facility <span className="text-rose-500">*</span>
              </label>
              <select
                name="hospitalId"
                value={formData.hospitalId}
                onChange={handleChange}
                disabled={loadingMeta}
                className={`w-full px-3 py-2 text-sm border rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors ${
                  formErrors.hospitalId ? 'border-rose-500' : 'border-slate-300'
                }`}
              >
                {hospitals.length === 0 ? (
                  <option value="">Loading hospitals...</option>
                ) : (
                  hospitals.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.code})
                    </option>
                  ))
                )}
              </select>
              {formErrors.hospitalId && (
                <span className="text-xs text-rose-500 mt-1 block">
                  {formErrors.hospitalId}
                </span>
              )}
            </div>

            {/* First & Last Name */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  First Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  placeholder="e.g. Ramesh"
                  className={`w-full px-3 py-2 text-sm border rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors ${
                    formErrors.firstName ? 'border-rose-500' : 'border-slate-300'
                  }`}
                />
                {formErrors.firstName && (
                  <span className="text-xs text-rose-500 mt-1 block">
                    {formErrors.firstName}
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Last Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  placeholder="e.g. Patel"
                  className={`w-full px-3 py-2 text-sm border rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors ${
                    formErrors.lastName ? 'border-rose-500' : 'border-slate-300'
                  }`}
                />
                {formErrors.lastName && (
                  <span className="text-xs text-rose-500 mt-1 block">
                    {formErrors.lastName}
                  </span>
                )}
              </div>
            </div>

            {/* Email & Password */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="e.g. ramesh@example.com"
                  className={`w-full px-3 py-2 text-sm border rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors ${
                    formErrors.email ? 'border-rose-500' : 'border-slate-300'
                  }`}
                />
                {formErrors.email && (
                  <span className="text-xs text-rose-500 mt-1 block">
                    {formErrors.email}
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Create Password <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Min. 8 chars (1 letter, 1 number)"
                  className={`w-full px-3 py-2 text-sm border rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors ${
                    formErrors.password ? 'border-rose-500' : 'border-slate-300'
                  }`}
                />
                {formErrors.password && (
                  <span className="text-xs text-rose-500 mt-1 block">
                    {formErrors.password}
                  </span>
                )}
              </div>
            </div>

            {/* DOB, Gender, Blood Group */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Date of Birth <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  name="dateOfBirth"
                  value={formData.dateOfBirth}
                  onChange={handleChange}
                  className={`w-full px-3 py-2 text-sm border rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors ${
                    formErrors.dateOfBirth ? 'border-rose-500' : 'border-slate-300'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Gender <span className="text-rose-500">*</span>
                </label>
                <select
                  name="gender"
                  value={formData.gender}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Blood Group
                </label>
                <select
                  name="bloodGroup"
                  value={formData.bloodGroup}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
                >
                  <option value="UNKNOWN">Unknown</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                </select>
              </div>
            </div>

            {/* Phone & Address */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Mobile Phone Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="e.g. +91 9123456789"
                className={`w-full px-3 py-2 text-sm border rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors ${
                  formErrors.phone ? 'border-rose-500' : 'border-slate-300'
                }`}
              />
              {formErrors.phone && (
                <span className="text-xs text-rose-500 mt-1 block">
                  {formErrors.phone}
                </span>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Residential Address (Optional)
              </label>
              <textarea
                name="address"
                value={formData.address}
                onChange={handleChange}
                rows={2}
                placeholder="Street name, landmark..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors font-sans"
              />
            </div>

            <div className="pt-2">
              <LightButton
                type="submit"
                variant="primary"
                disabled={submitting}
                className="w-full py-3 text-sm font-semibold shadow-sm"
              >
                {submitting ? 'Registering...' : 'Register & Enter Portal'}
              </LightButton>
            </div>

            <div className="text-center pt-3 text-sm text-slate-500">
              Already registered with this hospital?{' '}
              <Link to="/login" className="text-primary font-semibold hover:text-primary-700 transition-colors">
                Log In
              </Link>
            </div>
          </form>
        </AppCard>
      </div>
    </div>
  );
}
