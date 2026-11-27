import React, { useState, useEffect } from 'react';
import { LightButton } from '@hms/shared-ui';
import { isValidEmail, isValidPhone } from '@hms/shared-utils';
export function HospitalCreateModal({
  isOpen,
  onClose,
  onCreated,
  apiService
}) {
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    registration_number: '',
    contact_email: '',
    contact_phone: '',
    alternate_phone: '',
    address_line1: '',
    address_line2: '',
    country_id: '',
    state_id: '',
    city_id: '',
    postal_code: '',
    status: 'ACTIVE'
  });
  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [cities, setCities] = useState([]);
  const [loadingLocations, setLoadingLocations] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [apiError, setApiError] = useState(null);

  // Load countries on open
  useEffect(() => {
    if (isOpen) {
      setApiError(null);
      setFormErrors({});
      loadCountries();
    }
  }, [isOpen]);
  const loadCountries = async () => {
    try {
      setLoadingLocations(true);
      const list = await apiService.getCountries();
      setCountries(list);
      // Auto-select India or first country if available
      const defaultCountry = list.find(c => c.code === 'IN') || list[0];
      if (defaultCountry) {
        setFormData(prev => ({
          ...prev,
          country_id: defaultCountry.id
        }));
        loadStates(defaultCountry.id);
      }
    } catch (err) {
      console.error('Failed to load countries:', err);
    } finally {
      setLoadingLocations(false);
    }
  };
  const loadStates = async countryId => {
    if (!countryId) {
      setStates([]);
      setCities([]);
      return;
    }
    try {
      const list = await apiService.getStates(countryId);
      setStates(list);
      setCities([]);
    } catch (err) {
      console.error('Failed to load states:', err);
    }
  };
  const loadCities = async stateId => {
    if (!stateId) {
      setCities([]);
      return;
    }
    try {
      const list = await apiService.getCities(stateId);
      setCities(list);
    } catch (err) {
      console.error('Failed to load cities:', err);
    }
  };
  const handleCountryChange = e => {
    const cid = e.target.value;
    setFormData(prev => ({
      ...prev,
      country_id: cid,
      state_id: '',
      city_id: ''
    }));
    loadStates(cid);
  };
  const handleStateChange = e => {
    const sid = e.target.value;
    setFormData(prev => ({
      ...prev,
      state_id: sid,
      city_id: ''
    }));
    loadCities(sid);
  };
  const handleChange = e => {
    const {
      name,
      value
    } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'code' ? value.toUpperCase().trim() : value
    }));
    if (formErrors[name]) {
      setFormErrors(prev => ({
        ...prev,
        [name]: null
      }));
    }
  };
  const validate = () => {
    const errors = {};
    if (!formData.name.trim()) errors.name = 'Hospital name is required';
    if (!formData.code.trim()) errors.code = 'Hospital code is required';
    if (!formData.contact_email.trim()) {
      errors.contact_email = 'Contact email is required';
    } else if (!isValidEmail(formData.contact_email)) {
      errors.contact_email = 'Invalid email address format';
    }
    if (!formData.contact_phone.trim()) {
      errors.contact_phone = 'Contact phone is required';
    } else if (!isValidPhone(formData.contact_phone)) {
      errors.contact_phone = 'Invalid phone number (7-15 digits required)';
    }
    if (!formData.address_line1.trim()) errors.address_line1 = 'Address line 1 is required';
    if (!formData.country_id) errors.country_id = 'Country is required';
    if (!formData.state_id) errors.state_id = 'State is required';
    if (!formData.city_id) errors.city_id = 'City is required';
    return errors;
  };
  const handleSubmit = async e => {
    e.preventDefault();
    setApiError(null);
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    try {
      setSubmitting(true);
      const res = await apiService.createHospital(formData);
      onCreated(res.data);
      onClose();
    } catch (err) {
      setApiError(err.message || 'Failed to create hospital');
    } finally {
      setSubmitting(false);
    }
  };
  if (!isOpen) return null;
  return <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200 font-sans">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="m-0 text-lg font-semibold text-slate-900">
              Add New Hospital Tenant
            </h3>
            <p className="m-0 mt-0.5 text-xs text-slate-500">
              Create an isolated hospital tenant record with verified contact and location profile
            </p>
          </div>
          <button onClick={onClose} disabled={submitting} className="bg-transparent border-0 text-2xl cursor-pointer text-slate-400 hover:text-slate-600 transition-colors p-1 leading-none">
            ×
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 overflow-y-auto flex-1">
            {apiError && <div className="bg-red-50 border border-red-200 text-red-800 rounded-md py-3 px-4 text-sm mb-5">
                <strong>Error:</strong> {apiError}
              </div>}

            <div className="grid grid-cols-2 gap-4">
              {/* Hospital Name */}
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Hospital Name <span className="text-red-600">*</span>
                </label>
                <input type="text" name="name" value={formData.name} onChange={handleChange} placeholder="e.g. Metro City General Hospital" className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.name ? "border border-red-600" : "border border-slate-300")} />
                {formErrors.name && <span className="text-red-600 text-xs">{formErrors.name}</span>}
              </div>

              {/* Hospital Code */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Hospital Code <span className="text-red-600">*</span>
                </label>
                <input type="text" name="code" value={formData.code} onChange={handleChange} placeholder="e.g. METRO-01" className={"w-full py-2 px-3 rounded-md text-sm box-border uppercase" + " " + (formErrors.code ? "border border-red-600" : "border border-slate-300")} />
                {formErrors.code && <span className="text-red-600 text-xs">{formErrors.code}</span>}
                <span className="text-[11px] text-slate-500">Unique identifier for database tenant isolation</span>
              </div>

              {/* Registration Number */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Registration Number
                </label>
                <input type="text" name="registration_number" value={formData.registration_number} onChange={handleChange} placeholder="e.g. REG-HOSP-2026-09" className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border" />
              </div>

              {/* Contact Email */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Contact Email <span className="text-red-600">*</span>
                </label>
                <input type="email" name="contact_email" value={formData.contact_email} onChange={handleChange} placeholder="contact@metrohospital.org" className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.contact_email ? "border border-red-600" : "border border-slate-300")} />
                {formErrors.contact_email && <span className="text-red-600 text-xs">{formErrors.contact_email}</span>}
              </div>

              {/* Contact Phone */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Contact Phone <span className="text-red-600">*</span>
                </label>
                <input type="tel" name="contact_phone" value={formData.contact_phone} onChange={handleChange} placeholder="+91-9876543210" className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.contact_phone ? "border border-red-600" : "border border-slate-300")} />
                {formErrors.contact_phone && <span className="text-red-600 text-xs">{formErrors.contact_phone}</span>}
              </div>

              {/* Alternate Phone */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Alternate Phone
                </label>
                <input type="tel" name="alternate_phone" value={formData.alternate_phone} onChange={handleChange} placeholder="Optional landline / secondary" className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border" />
              </div>

              {/* Status */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Initial Status
                </label>
                <select name="status" value={formData.status} onChange={handleChange} className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border bg-white">
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                </select>
              </div>

              {/* Address Line 1 */}
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Address Line 1 <span className="text-red-600">*</span>
                </label>
                <input type="text" name="address_line1" value={formData.address_line1} onChange={handleChange} placeholder="Street address, building number" className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.address_line1 ? "border border-red-600" : "border border-slate-300")} />
                {formErrors.address_line1 && <span className="text-red-600 text-xs">{formErrors.address_line1}</span>}
              </div>

              {/* Address Line 2 */}
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Address Line 2 (Optional)
                </label>
                <input type="text" name="address_line2" value={formData.address_line2} onChange={handleChange} placeholder="Suite, unit, floor, landmark" className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border" />
              </div>

              {/* Location Cascading Masters */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Country <span className="text-red-600">*</span>
                </label>
                <select name="country_id" value={formData.country_id} onChange={handleCountryChange} className={"w-full py-2 px-3 rounded-md text-sm box-border bg-white" + " " + (formErrors.country_id ? "border border-red-600" : "border border-slate-300")}>
                  <option value="">Select Country</option>
                  {countries.map(c => <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>)}
                </select>
                {formErrors.country_id && <span className="text-red-600 text-xs">{formErrors.country_id}</span>}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  State <span className="text-red-600">*</span>
                </label>
                <select name="state_id" value={formData.state_id} onChange={handleStateChange} disabled={!formData.country_id || states.length === 0} className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.state_id ? "border border-red-600" : "border border-slate-300") + " " + (!formData.country_id ? "bg-slate-100" : "bg-white")}>
                  <option value="">{states.length === 0 ? 'No states available' : 'Select State'}</option>
                  {states.map(s => <option key={s.id} value={s.id}>
                      {s.name}
                    </option>)}
                </select>
                {formErrors.state_id && <span className="text-red-600 text-xs">{formErrors.state_id}</span>}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  City <span className="text-red-600">*</span>
                </label>
                <select name="city_id" value={formData.city_id} onChange={handleChange} disabled={!formData.state_id || cities.length === 0} className={"w-full py-2 px-3 rounded-md text-sm box-border" + " " + (formErrors.city_id ? "border border-red-600" : "border border-slate-300") + " " + (!formData.state_id ? "bg-slate-100" : "bg-white")}>
                  <option value="">{cities.length === 0 ? 'No cities available' : 'Select City'}</option>
                  {cities.map(ct => <option key={ct.id} value={ct.id}>
                      {ct.name}
                    </option>)}
                </select>
                {formErrors.city_id && <span className="text-red-600 text-xs">{formErrors.city_id}</span>}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Postal Code
                </label>
                <input type="text" name="postal_code" value={formData.postal_code} onChange={handleChange} placeholder="e.g. 560001" className="w-full py-2 px-3 rounded-md border border-slate-300 text-sm box-border" />
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="py-4 px-6 border-t border-slate-200 flex items-center justify-end gap-3 bg-slate-50">
            <LightButton variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </LightButton>
            <LightButton variant="primary" onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Creating Hospital...' : 'Create Hospital'}
            </LightButton>
          </div>
        </form>
      </div>
    </div>;
}