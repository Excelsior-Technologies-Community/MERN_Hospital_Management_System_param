import React, { useState, useEffect } from 'react';
import { StatusBadge, LightButton } from '@hms/shared-ui';
import { formatDate } from '@hms/shared-utils';
export function HospitalViewModal({
  isOpen,
  onClose,
  hospitalId,
  onEdit,
  onAssignAdmin,
  apiService
}) {
  const [hospital, setHospital] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (isOpen && hospitalId) {
      loadHospitalDetails();
    }
  }, [isOpen, hospitalId]);
  const loadHospitalDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiService.getHospitalById(hospitalId);
      setHospital(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load hospital details');
    } finally {
      setLoading(false);
    }
  };
  if (!isOpen) return null;
  return <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200 font-sans">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div>
              <h3 className="m-0 text-lg font-semibold text-slate-900">
                {hospital ? hospital.name : 'Hospital Details'}
              </h3>
              <p className="m-0 mt-0.5 text-xs text-slate-500">
                Tenant Code: <strong className="text-primary">{hospital?.code || '...'}</strong>
              </p>
            </div>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-2xl cursor-pointer text-slate-400 hover:text-slate-600 transition-colors p-1 leading-none">
            ×
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {loading && <div className="text-center py-10 px-0 text-slate-500 text-sm">
              Loading hospital profile...
            </div>}

          {error && <div className="bg-red-50 border border-red-200 text-red-800 rounded-md py-3 px-4 text-sm">
              {error}
            </div>}

          {hospital && !loading && <div className="flex flex-col gap-6">
              {/* Status & Highlights */}
              <div className="flex items-center justify-between py-3.5 px-[18px] bg-slate-50 rounded-lg border border-slate-200 flex-wrap gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-medium text-slate-600">Status:</span>
                  <StatusBadge status={hospital.status === 'ACTIVE' ? 'active' : hospital.status === 'INACTIVE' ? 'neutral' : 'danger'} label={hospital.status} />
                  {hospital.registration_number && <span className="text-xs text-slate-500 ml-2">
                      Reg: {hospital.registration_number}
                    </span>}
                </div>

                <div className="flex gap-2">
                  <LightButton variant="secondary" onClick={() => {
                onEdit(hospital);
              }} className="py-1.5 px-3 text-xs">
                    Edit Hospital
                  </LightButton>
                  <LightButton variant="primary" onClick={() => {
                onAssignAdmin(hospital);
              }} className="py-1.5 px-3 text-xs">
                    + Assign Administrator
                  </LightButton>
                </div>
              </div>

              {/* Information Grid */}
              <div className="grid grid-cols-2 gap-5">
                {/* Contact Information */}
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <h4 className="mb-3 text-sm font-semibold text-slate-900">
                    Contact Details
                  </h4>
                  <div className="flex flex-col gap-2 text-xs">
                    <div>
                      <span className="text-slate-500 block text-[11px] uppercase">
                        Email Address
                      </span>
                      <strong className="text-slate-800">{hospital.contact_email}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px] uppercase">
                        Phone Number
                      </span>
                      <strong className="text-slate-800">{hospital.contact_phone}</strong>
                    </div>
                    {hospital.alternate_phone && <div>
                        <span className="text-slate-500 block text-[11px] uppercase">
                          Alternate Phone
                        </span>
                        <strong className="text-slate-800">{hospital.alternate_phone}</strong>
                      </div>}
                  </div>
                </div>

                {/* Address Information */}
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <h4 className="mb-3 text-sm font-semibold text-slate-900">
                    Location & Address
                  </h4>
                  <div className="flex flex-col gap-2 text-xs">
                    <div>
                      <span className="text-slate-500 block text-[11px] uppercase">
                        Street Address
                      </span>
                      <strong className="text-slate-800">
                        {hospital.address_line1}
                        {hospital.address_line2 ? `, ${hospital.address_line2}` : ''}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px] uppercase">
                        City, State & Country
                      </span>
                      <strong className="text-slate-800">
                        {[hospital.city_name, hospital.state_name, hospital.country_name].filter(Boolean).join(', ') || 'Not specified'}
                      </strong>
                    </div>
                    {hospital.postal_code && <div>
                        <span className="text-slate-500 block text-[11px] uppercase">
                          Postal Code
                        </span>
                        <strong className="text-slate-800">{hospital.postal_code}</strong>
                      </div>}
                  </div>
                </div>
              </div>

              {/* Assigned Administrators Section */}
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3.5">
                  <h4 className="m-0 text-sm font-semibold text-slate-900">
                    Assigned Hospital Administrators ({hospital.admins?.length || 0})
                  </h4>
                </div>

                {hospital.admins && hospital.admins.length > 0 ? <div className="flex flex-col gap-2.5">
                    {hospital.admins.map(adm => <div key={adm.assignment_id || adm.user_id} className="flex items-center justify-between py-3 px-3.5 border border-slate-200 rounded-md bg-slate-50 text-xs">
                        <div>
                          <div className="font-semibold text-slate-900">
                            {adm.first_name} {adm.last_name}
                          </div>
                          <div className="text-slate-500 text-xs mt-0.5">
                            {adm.email} {adm.phone ? `• ${adm.phone}` : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                          {adm.must_change_password ? <StatusBadge status="warning" label="Temp Password Pending" /> : <StatusBadge status="active" label="Password Active" />}
                          <StatusBadge status={adm.assignment_status === 'ACTIVE' ? 'active' : 'neutral'} label={adm.assignment_status} />
                          <span className="text-[11px] text-slate-400">
                            Assigned: {formatDate(adm.assigned_at)}
                          </span>
                        </div>
                      </div>)}
                  </div> : <div className="text-center p-6 bg-slate-50 rounded-md border border-dashed border-slate-300">
                    <p className="mb-2.5 text-xs text-slate-500">
                      No administrator is currently assigned to this hospital tenant.
                    </p>
                    <LightButton variant="primary" onClick={() => onAssignAdmin(hospital)} className="py-1.5 px-3.5 text-xs">
                      Provision Hospital Admin
                    </LightButton>
                  </div>}
              </div>

              {/* Metadata */}
              <div className="text-xs text-slate-400 flex gap-5 border-t border-slate-100 pt-3">
                <span>Created: {formatDate(hospital.created_at)}</span>
                {hospital.creator_name && <span>Created By: {hospital.creator_name}</span>}
                {hospital.updated_at && <span>Last Updated: {formatDate(hospital.updated_at)}</span>}
              </div>
            </div>}
        </div>

        {/* Footer */}
        <div className="py-3.5 px-6 border-t border-slate-200 flex items-center justify-end bg-slate-50">
          <LightButton variant="secondary" onClick={onClose}>
            Close
          </LightButton>
        </div>
      </div>
    </div>;
}