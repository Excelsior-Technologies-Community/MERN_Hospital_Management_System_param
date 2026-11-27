import React, { useState, useEffect } from 'react';
import { AppCard, StatusBadge, LightButton } from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';
import { createHospitalPharmacyApiService } from '../api/hospitalPharmacyApi.js';
export default function HospitalPharmacyPage() {
  const {
    apiUrl,
    token
  } = useAuth();
  const api = createHospitalPharmacyApiService(apiUrl, token);
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'transactions' | 'catalog' | 'refunds' | 'audit'

  // Dashboard State
  const [dashboardData, setDashboardData] = useState(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);

  // Transactions State
  const [pharmacyTransactions, setPharmacyTransactions] = useState([]);
  const [loadingTransactions, setLoadingTransactions] = useState(false);
  const [txSearch, setTxSearch] = useState('');
  const [txStartDate, setTxStartDate] = useState('');
  const [txEndDate, setTxEndDate] = useState('');
  const [txPaymentStatus, setTxPaymentStatus] = useState('ALL');
  const [txDispensingStatus, setTxDispensingStatus] = useState('ALL');
  const [txTransactionStatus, setTxTransactionStatus] = useState('ALL');
  const [txPage, setTxPage] = useState(1);
  const [txPagination, setTxPagination] = useState({
    total: 0,
    totalPages: 1
  });

  // Refund State
  const [refunds, setRefunds] = useState([]);
  const [loadingRefunds, setLoadingRefunds] = useState(false);
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
  const [refundFormData, setRefundFormData] = useState({
    billId: '',
    medicineId: '',
    quantity: 1,
    refundAmount: '',
    reason: ''
  });

  // Receipt Modal State
  const [selectedBillReceipt, setSelectedBillReceipt] = useState(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);

  // Catalog State
  const [medicines, setMedicines] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [lowStockFilter, setLowStockFilter] = useState(false);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 1
  });

  // Add / Edit Medicine Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState(null);
  const [addFormData, setAddFormData] = useState({
    brandName: '',
    genericName: '',
    categoryId: '',
    sku: '',
    strength: '',
    dosageForm: 'Tablet',
    manufacturer: '',
    reorderLevel: 10,
    isActive: true,
    batchNumber: '',
    expiryDate: '',
    purchasePrice: '',
    sellingPrice: '',
    quantity: ''
  });

  // Restock Batch Modal
  const [isRestockModalOpen, setIsRestockModalOpen] = useState(false);
  const [restockMedicine, setRestockMedicine] = useState(null);
  const [restockFormData, setRestockFormData] = useState({
    batchNumber: '',
    expiryDate: '',
    purchasePrice: '',
    sellingPrice: '',
    quantity: ''
  });

  // View Details / Batches Modal
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedMedicineDetails, setSelectedMedicineDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Audit Log State
  const [transactions, setTransactions] = useState([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState(null);
  const loadCategories = async () => {
    try {
      const res = await api.getCategories();
      setCategories(res.data?.categories || res.data?.globalCategories || []);
    } catch (err) {
      console.error('Failed to load categories:', err);
    }
  };
  const loadMedicines = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getMedicines({
        search,
        categoryId: selectedCategory,
        status: selectedStatus,
        lowStock: lowStockFilter ? 'true' : undefined,
        page,
        limit: 15
      });
      setMedicines(res.data?.medicines || []);
      setPagination(res.data?.pagination || {
        total: 0,
        totalPages: 1
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  const loadDashboard = async () => {
    try {
      setLoadingDashboard(true);
      setError(null);
      const res = await api.getDashboard();
      setDashboardData(res.data);
    } catch (err) {
      console.error('Failed to load pharmacy dashboard:', err);
      setError(err.message);
    } finally {
      setLoadingDashboard(false);
    }
  };
  const loadTransactions = async () => {
    try {
      setLoadingTransactions(true);
      setError(null);
      const res = await api.getTransactions({
        search: txSearch,
        startDate: txStartDate || undefined,
        endDate: txEndDate || undefined,
        paymentStatus: txPaymentStatus,
        dispensingStatus: txDispensingStatus,
        transactionStatus: txTransactionStatus,
        page: txPage,
        limit: 15
      });
      setPharmacyTransactions(res.data?.transactions || []);
      setTxPagination(res.data?.pagination || {
        total: 0,
        totalPages: 1
      });
    } catch (err) {
      console.error('Failed to load pharmacy transactions:', err);
      setError(err.message);
    } finally {
      setLoadingTransactions(false);
    }
  };
  const loadRefunds = async () => {
    try {
      setLoadingRefunds(true);
      setError(null);
      const res = await api.getRefunds({
        limit: 50
      });
      setRefunds(res.data?.refunds || []);
    } catch (err) {
      console.error('Failed to load refunds:', err);
      setError(err.message);
    } finally {
      setLoadingRefunds(false);
    }
  };
  const handleViewReceipt = async billId => {
    try {
      setLoadingReceipt(true);
      const res = await api.getBillById(billId);
      setSelectedBillReceipt(res.data?.bill || res.data);
    } catch (err) {
      alert('Failed to load bill receipt: ' + err.message);
    } finally {
      setLoadingReceipt(false);
    }
  };
  const handleCreateRefundSubmit = async e => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setModalError(null);
      await api.createRefund({
        billId: parseInt(refundFormData.billId, 10),
        medicineId: parseInt(refundFormData.medicineId, 10),
        quantity: parseInt(refundFormData.quantity, 10),
        refundAmount: parseFloat(refundFormData.refundAmount),
        reason: refundFormData.reason
      });
      setSuccessMsg('Pharmacy refund recorded successfully');
      setIsRefundModalOpen(false);
      loadRefunds();
      if (activeTab === 'dashboard') loadDashboard();
      if (activeTab === 'transactions') loadTransactions();
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSubmitting(false);
    }
  };
  const handleTxSearchSubmit = e => {
    e.preventDefault();
    setTxPage(1);
    loadTransactions();
  };
  const loadStockAudit = async () => {
    try {
      setLoadingAudit(true);
      const res = await api.getStockTransactions({
        limit: 50
      });
      setTransactions(res.data?.transactions || []);
    } catch (err) {
      console.error('Failed to load stock audit:', err);
    } finally {
      setLoadingAudit(false);
    }
  };
  useEffect(() => {
    loadCategories();
  }, []);
  useEffect(() => {
    if (activeTab === 'dashboard') {
      loadDashboard();
    } else if (activeTab === 'transactions') {
      loadTransactions();
    } else if (activeTab === 'catalog') {
      loadMedicines();
    } else if (activeTab === 'refunds') {
      loadRefunds();
    } else if (activeTab === 'audit') {
      loadStockAudit();
    }
  }, [activeTab, selectedCategory, selectedStatus, lowStockFilter, page, txPaymentStatus, txDispensingStatus, txTransactionStatus, txPage]);
  const handleSearchSubmit = e => {
    e.preventDefault();
    setPage(1);
    loadMedicines();
  };
  const handleOpenAddModal = () => {
    setEditingMedicine(null);
    setAddFormData({
      brandName: '',
      genericName: '',
      categoryId: categories[0]?.id || '',
      sku: '',
      strength: '',
      dosageForm: 'Tablet',
      manufacturer: '',
      reorderLevel: 10,
      isActive: true,
      batchNumber: `BATCH-${Date.now().toString().slice(-4)}`,
      expiryDate: '',
      purchasePrice: '',
      sellingPrice: '',
      quantity: ''
    });
    setModalError(null);
    setIsAddModalOpen(true);
  };
  const handleOpenEditModal = med => {
    setEditingMedicine(med);
    setAddFormData({
      brandName: med.brand_name,
      genericName: med.generic_name,
      categoryId: med.category_id,
      sku: med.sku,
      strength: med.strength,
      dosageForm: med.dosage_form,
      manufacturer: med.manufacturer || '',
      reorderLevel: med.reorder_level || 10,
      isActive: Boolean(med.is_active)
    });
    setModalError(null);
    setIsAddModalOpen(true);
  };
  const handleOpenRestockModal = med => {
    setRestockMedicine(med);
    setRestockFormData({
      batchNumber: `BATCH-${Date.now().toString().slice(-4)}`,
      expiryDate: '',
      purchasePrice: med.purchase_price || '',
      sellingPrice: med.unit_price || '',
      quantity: ''
    });
    setModalError(null);
    setIsRestockModalOpen(true);
  };
  const handleOpenDetailsModal = async med => {
    try {
      setLoadingDetails(true);
      setIsDetailsModalOpen(true);
      const res = await api.getMedicine(med.id);
      setSelectedMedicineDetails(res.data);
    } catch (err) {
      alert(err.message);
      setIsDetailsModalOpen(false);
    } finally {
      setLoadingDetails(false);
    }
  };
  const handleAddOrEditSubmit = async e => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setModalError(null);
      if (editingMedicine) {
        await api.updateMedicine(editingMedicine.id, {
          brandName: addFormData.brandName,
          genericName: addFormData.genericName,
          categoryId: addFormData.categoryId,
          strength: addFormData.strength,
          dosageForm: addFormData.dosageForm,
          manufacturer: addFormData.manufacturer,
          reorderLevel: parseInt(addFormData.reorderLevel, 10),
          isActive: addFormData.isActive
        });
        setSuccessMsg(`Medicine "${addFormData.brandName}" updated successfully.`);
      } else {
        await api.createMedicine(addFormData);
        setSuccessMsg(`Medicine "${addFormData.brandName}" added to inventory successfully.`);
      }
      setIsAddModalOpen(false);
      loadMedicines();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSubmitting(false);
    }
  };
  const handleRestockSubmit = async e => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setModalError(null);
      await api.addBatch(restockMedicine.id, {
        batchNumber: restockFormData.batchNumber,
        expiryDate: restockFormData.expiryDate,
        purchasePrice: restockFormData.purchasePrice ? parseFloat(restockFormData.purchasePrice) : 0,
        sellingPrice: parseFloat(restockFormData.sellingPrice),
        quantity: parseInt(restockFormData.quantity, 10)
      });
      setSuccessMsg(`Batch "${restockFormData.batchNumber}" added to "${restockMedicine.brand_name}" successfully.`);
      setIsRestockModalOpen(false);
      loadMedicines();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSubmitting(false);
    }
  };
  const handleToggleStatus = async med => {
    const nextStatus = !med.is_active;
    const action = nextStatus ? 'activate' : 'deactivate';
    if (!window.confirm(`Are you sure you want to ${action} "${med.brand_name}"?`)) return;
    try {
      await api.toggleStatus(med.id, nextStatus);
      setSuccessMsg(`Medicine "${med.brand_name}" ${nextStatus ? 'activated' : 'deactivated'} successfully.`);
      loadMedicines();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      setError(err.message);
    }
  };
  return <div>
      {/* Page Header */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="mb-1.5 text-2xl font-bold text-slate-900">
            💊 Pharmacy & Medicine Inventory
          </h1>
          <p className="m-0 text-sm text-slate-500">
            Manage hospital medicine catalog, batches, unit prices, stock levels, and audit movements.
          </p>
        </div>
        <button onClick={handleOpenAddModal} className="bg-primary text-white border-0 rounded-lg py-2.5 px-[18px] text-sm font-semibold cursor-pointer inline-flex items-center gap-2">
          <span>➕</span> Add New Medicine
        </button>
      </div>

      {/* Alerts */}
      {successMsg && <div className="py-3 px-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg mb-5 text-sm">
          ✓ {successMsg}
        </div>}
      {error && <div className="py-3 px-4 bg-red-50 border border-red-200 text-red-800 rounded-lg mb-5 text-sm">
          ⚠️ {error}
        </div>}

      {/* Navigation Tabs */}
      <div className="flex gap-2 border-b border-slate-200 mb-5 flex-wrap">
        <button onClick={() => setActiveTab('dashboard')} className={"py-2.5 px-[18px] border-0 bg-transparent text-sm cursor-pointer" + " " + (activeTab === 'dashboard' ? "border-b-2 border-primary" : "border-b-2 border-[transparent]") + " " + (activeTab === 'dashboard' ? "text-primary" : "text-slate-500") + " " + (activeTab === 'dashboard' ? "font-semibold" : "font-medium")}>
          📊 Pharmacy Dashboard
        </button>
        <button onClick={() => setActiveTab('transactions')} className={"py-2.5 px-[18px] border-0 bg-transparent text-sm cursor-pointer" + " " + (activeTab === 'transactions' ? "border-b-2 border-primary" : "border-b-2 border-[transparent]") + " " + (activeTab === 'transactions' ? "text-primary" : "text-slate-500") + " " + (activeTab === 'transactions' ? "font-semibold" : "font-medium")}>
          💳 Transaction History
        </button>
        <button onClick={() => setActiveTab('catalog')} className={"py-2.5 px-[18px] border-0 bg-transparent text-sm cursor-pointer" + " " + (activeTab === 'catalog' ? "border-b-2 border-primary" : "border-b-2 border-[transparent]") + " " + (activeTab === 'catalog' ? "text-primary" : "text-slate-500") + " " + (activeTab === 'catalog' ? "font-semibold" : "font-medium")}>
          📦 Medicine Catalog & Stock ({pagination.total})
        </button>
        <button onClick={() => setActiveTab('refunds')} className={"py-2.5 px-[18px] border-0 bg-transparent text-sm cursor-pointer" + " " + (activeTab === 'refunds' ? "border-b-2 border-primary" : "border-b-2 border-[transparent]") + " " + (activeTab === 'refunds' ? "text-primary" : "text-slate-500") + " " + (activeTab === 'refunds' ? "font-semibold" : "font-medium")}>
          🔄 Refund Records ({refunds.length})
        </button>
        <button onClick={() => setActiveTab('audit')} className={"py-2.5 px-[18px] border-0 bg-transparent text-sm cursor-pointer" + " " + (activeTab === 'audit' ? "border-b-2 border-primary" : "border-b-2 border-[transparent]") + " " + (activeTab === 'audit' ? "text-primary" : "text-slate-500") + " " + (activeTab === 'audit' ? "font-semibold" : "font-medium")}>
          📋 Stock Movement Audit History
        </button>
      </div>

      {/* TAB 1: PHARMACY DASHBOARD */}
      {activeTab === 'dashboard' && <div className="flex flex-col gap-5">
          {/* Dashboard Summary Cards */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
            <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5 shadow-sm">
              <span className="text-xs text-slate-500 font-semibold uppercase">Total Prescriptions</span>
              <div className="text-3xl font-extrabold text-primary mt-1">
                {loadingDashboard ? '...' : dashboardData?.summary?.totalPrescriptions ?? 0}
              </div>
              <span className="text-xs text-primary">Doctor prescriptions</span>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5 shadow-sm">
              <span className="text-xs text-slate-500 font-semibold uppercase">Pending Dispensing</span>
              <div className="text-3xl font-extrabold text-amber-600 mt-1">
                {loadingDashboard ? '...' : dashboardData?.summary?.pendingDispensing ?? 0}
              </div>
              <span className="text-xs text-amber-600">Awaiting dispensing</span>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5 shadow-sm">
              <span className="text-xs text-slate-500 font-semibold uppercase">Completed Bills</span>
              <div className="text-3xl font-extrabold text-green-600 mt-1">
                {loadingDashboard ? '...' : dashboardData?.summary?.completedBills ?? 0}
              </div>
              <span className="text-xs text-green-600">Paid & fulfilled</span>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5 shadow-sm">
              <span className="text-xs text-slate-500 font-semibold uppercase">Pending Payments</span>
              <div className="text-3xl font-extrabold text-orange-600 mt-1">
                {loadingDashboard ? '...' : dashboardData?.summary?.pendingPayments ?? 0}
              </div>
              <span className="text-xs text-orange-600">Uncollected bills</span>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5 shadow-sm">
              <span className="text-xs text-slate-500 font-semibold uppercase">Low-Stock Alerts</span>
              <div className="text-3xl font-extrabold text-red-600 mt-1">
                {loadingDashboard ? '...' : dashboardData?.summary?.lowStockMedicines ?? 0}
              </div>
              <span className="text-xs text-red-600">At or below reorder level</span>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl py-[18px] px-5 shadow-sm">
              <span className="text-xs text-slate-500 font-semibold uppercase">Revenue Collected</span>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">
                ₹{loadingDashboard ? '...' : Number(dashboardData?.summary?.totalRevenue || 0).toFixed(2)}
              </div>
              <span className="text-xs text-green-600">Pharmacy billing total</span>
            </div>
          </div>

          {/* Two-column layout: Critical Low Stock & Recent Transactions */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(400px,1fr))] gap-5">
            {/* Low Stock List */}
            <AppCard title="⚠️ Critical Low-Stock Medicines" subtitle="Medicines requiring immediate restocking">
              {loadingDashboard ? <div className="p-[30px] text-center text-slate-500">Loading stock levels...</div> : dashboardData?.lowStockList?.length === 0 ? <div className="p-[30px] text-center text-green-600 text-sm">
                  ✓ All active medicines have sufficient inventory above reorder thresholds.
                </div> : <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="py-2.5 px-3">Brand Name</th>
                        <th className="py-2.5 px-3">Generic Name</th>
                        <th className="py-2.5 px-3">Current Stock</th>
                        <th className="py-2.5 px-3">Reorder Level</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboardData?.lowStockList?.map(m => <tr key={m.id} className="border-b border-slate-100">
                          <td className="py-2.5 px-3 font-bold text-slate-900">{m.brand_name}</td>
                          <td className="py-2.5 px-3 text-slate-500">{m.generic_name}</td>
                          <td className="py-2.5 px-3 font-extrabold text-red-600">{m.total_stock} units</td>
                          <td className="py-2.5 px-3 text-slate-500">{m.reorder_level} units</td>
                        </tr>)}
                    </tbody>
                  </table>
                </div>}
            </AppCard>

            {/* Recent Completed Transactions */}
            <AppCard title="⚡ Recent Completed Transactions" subtitle="Latest fulfilled pharmacy purchases">
              {loadingDashboard ? <div className="p-[30px] text-center text-slate-500">Loading transactions...</div> : dashboardData?.recentTransactions?.length === 0 ? <div className="p-[30px] text-center text-slate-500 text-sm">
                  No recent completed pharmacy transactions recorded.
                </div> : <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="py-2.5 px-3">Bill #</th>
                        <th className="py-2.5 px-3">Patient</th>
                        <th className="py-2.5 px-3">Amount</th>
                        <th className="py-2.5 px-3">Method</th>
                        <th className="py-2.5 px-3 text-center">Receipt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboardData?.recentTransactions?.map(tx => <tr key={tx.bill_id} className="border-b border-slate-100">
                          <td className="py-2.5 px-3 font-bold text-primary">{tx.bill_number}</td>
                          <td className="py-2.5 px-3">{tx.patient_name}</td>
                          <td className="py-2.5 px-3 font-extrabold">₹{Number(tx.net_amount).toFixed(2)}</td>
                          <td className="py-2.5 px-3">
                            <span className="text-[11px] font-bold py-0.5 px-2 rounded bg-slate-100 text-slate-600">
                              {tx.payment_method}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button onClick={() => handleViewReceipt(tx.bill_id)} className="py-1 px-2.5 text-xs rounded border border-slate-300 bg-white text-primary cursor-pointer font-semibold">
                              View
                            </button>
                          </td>
                        </tr>)}
                    </tbody>
                  </table>
                </div>}
            </AppCard>
          </div>
        </div>}

      {/* TAB 2: PHARMACY TRANSACTION HISTORY */}
      {activeTab === 'transactions' && <div className="flex flex-col gap-5">
          {/* Filters Bar */}
          <AppCard className="py-4 px-5">
            <form onSubmit={handleTxSearchSubmit} className="flex gap-3 flex-wrap items-center">
              <div className="flex-[2] min-w-60">
                <input type="text" placeholder="Search by Bill #, Patient name, UHID, Rx #, Medicine..." value={txSearch} onChange={e => setTxSearch(e.target.value)} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
              </div>

              <div className="min-w-[130px]">
                <input type="date" value={txStartDate} onChange={e => {
              setTxStartDate(e.target.value);
              setTxPage(1);
            }} title="Start Date" className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs" />
              </div>

              <div className="min-w-[130px]">
                <input type="date" value={txEndDate} onChange={e => {
              setTxEndDate(e.target.value);
              setTxPage(1);
            }} title="End Date" className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs" />
              </div>

              <div className="min-w-35">
                <select value={txPaymentStatus} onChange={e => {
              setTxPaymentStatus(e.target.value);
              setTxPage(1);
            }} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-xs bg-white">
                  <option value="ALL">All Payment Statuses</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="PENDING">Pending</option>
                  <option value="REFUNDED">Refunded</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>

              <div className="min-w-35">
                <select value={txDispensingStatus} onChange={e => {
              setTxDispensingStatus(e.target.value);
              setTxPage(1);
            }} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-xs bg-white">
                  <option value="ALL">All Dispensing</option>
                  <option value="DISPENSED">Dispensed</option>
                  <option value="PENDING">Pending Dispensing</option>
                </select>
              </div>

              <div className="min-w-35">
                <select value={txTransactionStatus} onChange={e => {
              setTxTransactionStatus(e.target.value);
              setTxPage(1);
            }} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-xs bg-white">
                  <option value="ALL">All Transactions</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="PENDING">Pending</option>
                  <option value="REFUNDED">Refunded</option>
                </select>
              </div>

              <button type="submit" className="py-[9px] px-[18px] bg-primary text-white border-0 rounded-md text-sm font-semibold cursor-pointer">
                Search
              </button>

              <button type="button" onClick={() => {
            setTxSearch('');
            setTxStartDate('');
            setTxEndDate('');
            setTxPaymentStatus('ALL');
            setTxDispensingStatus('ALL');
            setTxTransactionStatus('ALL');
            setTxPage(1);
            loadTransactions();
          }} className="py-[9px] px-3.5 bg-slate-100 text-slate-600 border border-slate-300 rounded-md text-sm cursor-pointer">
                Reset
              </button>
            </form>
          </AppCard>

          {/* Transactions Table */}
          <AppCard title={`Pharmacy Transactions (${txPagination.total})`} subtitle="Detailed itemized audit log of medicine billing and dispensing events">
            {loadingTransactions ? <div className="p-10 text-center text-slate-500">Loading pharmacy transaction history...</div> : pharmacyTransactions.length === 0 ? <div className="p-10 text-center text-slate-500">
                No pharmacy transactions match the specified search and filter criteria.
              </div> : <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                      <th className="py-3 px-3.5">Bill #</th>
                      <th className="py-3 px-3.5">Rx #</th>
                      <th className="py-3 px-3.5">Patient</th>
                      <th className="py-3 px-3.5">Doctor</th>
                      <th className="py-3 px-3.5">Medicine</th>
                      <th className="py-3 px-3.5">Qty</th>
                      <th className="py-3 px-3.5">Unit Price</th>
                      <th className="py-3 px-3.5">Total</th>
                      <th className="py-3 px-3.5">Payment</th>
                      <th className="py-3 px-3.5">Dispensing</th>
                      <th className="py-3 px-3.5">Date & Time</th>
                      <th className="py-3 px-3.5 text-center">Receipt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pharmacyTransactions.map(tx => <tr key={tx.transaction_item_id} className="border-b border-slate-100">
                        <td className="py-3 px-3.5 font-bold text-primary">{tx.bill_number}</td>
                        <td className="py-3 px-3.5 text-slate-500 text-xs">{tx.prescription_number}</td>
                        <td className="py-3 px-3.5">
                          <div className="font-semibold text-slate-900">{tx.patient_name}</div>
                          <div className="text-[11px] text-slate-500">{tx.patient_uhid}</div>
                        </td>
                        <td className="py-3 px-3.5 text-slate-600">{tx.doctor_name}</td>
                        <td className="py-3 px-3.5">
                          <div className="font-semibold text-slate-900">{tx.medicine_name}</div>
                          <div className="text-[11px] text-slate-500">{tx.dosage_form} • {tx.strength}</div>
                        </td>
                        <td className="py-3 px-3.5 font-bold">{tx.quantity}</td>
                        <td className="py-3 px-3.5">₹{Number(tx.unit_price).toFixed(2)}</td>
                        <td className="py-3 px-3.5 font-extrabold text-slate-900">₹{Number(tx.item_total_amount).toFixed(2)}</td>
                        <td className="py-3 px-3.5">
                          <div className="mb-1"><StatusBadge status={tx.payment_status} /></div>
                          <span className="text-[11px] text-slate-500">{tx.payment_method}</span>
                        </td>
                        <td className="py-3 px-3.5">
                          <span className={"inline-block py-0.5 px-2 rounded-xl text-[11px] font-bold mb-1" + " " + (tx.dispensing_status === 'DISPENSED' ? "bg-green-100" : "bg-amber-100") + " " + (tx.dispensing_status === 'DISPENSED' ? "text-green-800" : "text-amber-800")}>
                            {tx.dispensing_status}
                          </span>
                          <div className="text-[11px] text-slate-500">{tx.dispensing_staff_name}</div>
                        </td>
                        <td className="py-3 px-3.5 text-xs text-slate-500">
                          {tx.transaction_date ? String(tx.transaction_date).replace('T', ' ').slice(0, 16) : 'N/A'}
                        </td>
                        <td className="py-3 px-3.5 text-center">
                          <button onClick={() => handleViewReceipt(tx.bill_id)} className="py-1 px-2.5 text-xs rounded border border-slate-300 bg-white text-primary cursor-pointer font-semibold">
                            Receipt
                          </button>
                        </td>
                      </tr>)}
                  </tbody>
                </table>
              </div>}

            {/* Pagination Controls */}
            {txPagination.totalPages > 1 && <div className="flex justify-between items-center mt-5 pt-3 border-t border-slate-200">
                <span className="text-xs text-slate-500">
                  Page {txPage} of {txPagination.totalPages} ({txPagination.total} total items)
                </span>
                <div className="flex gap-2">
                  <button disabled={txPage <= 1} onClick={() => setTxPage(p => Math.max(1, p - 1))} className={"py-1.5 px-3 rounded-md border border-slate-300 text-xs" + " " + (txPage <= 1 ? "bg-slate-100" : "bg-white") + " " + (txPage <= 1 ? "cursor-not-allowed" : "cursor-pointer")}>
                    Previous
                  </button>
                  <button disabled={txPage >= txPagination.totalPages} onClick={() => setTxPage(p => Math.min(txPagination.totalPages, p + 1))} className={"py-1.5 px-3 rounded-md border border-slate-300 text-xs" + " " + (txPage >= txPagination.totalPages ? "bg-slate-100" : "bg-white") + " " + (txPage >= txPagination.totalPages ? "cursor-not-allowed" : "cursor-pointer")}>
                    Next
                  </button>
                </div>
              </div>}
          </AppCard>
        </div>}

      {/* TAB 4: REFUND RECORDS & PROCESSING */}
      {activeTab === 'refunds' && <div className="flex flex-col gap-5">
          <div className="flex justify-between items-center flex-wrap gap-3">
            <div>
              <h3 className="m-0 text-base font-bold text-slate-900">Pharmacy Refund History</h3>
              <p className="mt-1 text-xs text-slate-500">
                Track authorized refund adjustments linked to pharmacy bills and patient transactions
              </p>
            </div>
            <button onClick={() => {
          setRefundFormData({
            billId: '',
            medicineId: '',
            quantity: 1,
            refundAmount: '',
            reason: ''
          });
          setModalError(null);
          setIsRefundModalOpen(true);
        }} className="bg-red-600 text-white border-0 rounded-lg py-[9px] px-4 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
              <span>🔄</span> Process New Refund
            </button>
          </div>

          <AppCard title={`Recorded Refunds (${refunds.length})`}>
            {loadingRefunds ? <div className="p-10 text-center text-slate-500">Loading refund records...</div> : refunds.length === 0 ? <div className="p-10 text-center text-slate-500 text-sm">
                No pharmacy refund records found for this hospital.
              </div> : <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                      <th className="py-3 px-3.5">Refund ID</th>
                      <th className="py-3 px-3.5">Bill #</th>
                      <th className="py-3 px-3.5">Patient</th>
                      <th className="py-3 px-3.5">Medicine</th>
                      <th className="py-3 px-3.5">Qty Refunded</th>
                      <th className="py-3 px-3.5">Refund Amount</th>
                      <th className="py-3 px-3.5">Status</th>
                      <th className="py-3 px-3.5">Reason</th>
                      <th className="py-3 px-3.5">Authorized Staff</th>
                      <th className="py-3 px-3.5">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {refunds.map(rf => <tr key={rf.id} className="border-b border-slate-100">
                        <td className="py-3 px-3.5 font-bold text-red-600">#{rf.id}</td>
                        <td className="py-3 px-3.5 font-bold text-primary">{rf.bill_number}</td>
                        <td className="py-3 px-3.5">
                          <div className="font-semibold">{rf.patient_name}</div>
                          <div className="text-[11px] text-slate-500">{rf.patient_uhid}</div>
                        </td>
                        <td className="py-3 px-3.5 font-semibold">{rf.medicine_name}</td>
                        <td className="py-3 px-3.5 font-bold">{rf.quantity}</td>
                        <td className="py-3 px-3.5 font-extrabold text-red-600">₹{Number(rf.refund_amount).toFixed(2)}</td>
                        <td className="py-3 px-3.5">
                          <span className="text-[11px] font-bold py-0.5 px-2 rounded bg-red-100 text-red-800">
                            {rf.refund_status}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-slate-600">{rf.reason || 'N/A'}</td>
                        <td className="py-3 px-3.5 text-slate-500">{rf.refunded_by_name || 'Admin'}</td>
                        <td className="py-3 px-3.5 text-xs text-slate-500">
                          {rf.refunded_at ? String(rf.refunded_at).replace('T', ' ').slice(0, 16) : 'N/A'}
                        </td>
                      </tr>)}
                  </tbody>
                </table>
              </div>}
          </AppCard>
        </div>}

      {/* TAB 3: MEDICINE CATALOG (EXISTING) */}
      {activeTab === 'catalog' && <>
          {/* Filters Bar */}
          <AppCard className="mb-5 py-4 px-5">
            <form onSubmit={handleSearchSubmit} className="flex gap-3.5 flex-wrap items-center">
              <div className="flex-1 min-w-55">
                <input type="text" placeholder="Search by brand name, generic name, SKU, manufacturer..." value={search} onChange={e => setSearch(e.target.value)} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
              </div>

              <div className="min-w-40">
                <select value={selectedCategory} onChange={e => {
              setSelectedCategory(e.target.value);
              setPage(1);
            }} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm bg-white">
                  <option value="ALL">All Categories</option>
                  {categories.map(c => <option key={c.id} value={c.id}>
                      {c.name}
                    </option>)}
                </select>
              </div>

              <div className="min-w-[130px]">
                <select value={selectedStatus} onChange={e => {
              setSelectedStatus(e.target.value);
              setPage(1);
            }} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm bg-white">
                  <option value="ALL">All Statuses</option>
                  <option value="ACTIVE">Active Only</option>
                  <option value="INACTIVE">Inactive Only</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <input type="checkbox" id="lowStockCheck" checked={lowStockFilter} onChange={e => {
              setLowStockFilter(e.target.checked);
              setPage(1);
            }} className="cursor-pointer" />
                <label htmlFor="lowStockCheck" className="text-xs text-slate-700 cursor-pointer font-medium">
                  ⚠️ Low Stock Only
                </label>
              </div>

              <button type="submit" className="bg-slate-100 text-slate-700 border border-slate-300 rounded-md py-[9px] px-4 text-sm font-semibold cursor-pointer">
                Filter
              </button>
            </form>
          </AppCard>

          {/* Medicines Table */}
          <AppCard className="p-0 overflow-hidden">
            {loading ? <div className="p-12 text-center text-slate-500 text-sm">
                Loading hospital medicines...
              </div> : medicines.length === 0 ? <div className="p-12 text-center text-slate-500 text-sm">
                No medicines found matching the current filters.
              </div> : <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-3 px-4 font-semibold">Medicine</th>
                    <th className="py-3 px-4 font-semibold">Category & Form</th>
                    <th className="py-3 px-4 font-semibold">SKU</th>
                    <th className="py-3 px-4 font-semibold">Stock Level</th>
                    <th className="py-3 px-4 font-semibold">Unit Price</th>
                    <th className="py-3 px-4 font-semibold">Earliest Expiry</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {medicines.map((med, idx) => {
              const isLowStock = Number(med.total_stock) <= Number(med.reorder_level);
              return <tr key={med.id} className={(idx === medicines.length - 1 ? "border-b-0" : "border-b border-slate-100") + " " + (idx % 2 === 0 ? "bg-white" : "bg-slate-50")}>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 text-sm">
                            {med.brand_name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {med.generic_name} ({med.strength})
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div>{med.category_name}</div>
                          <div className="text-[11px] text-slate-500">{med.dosage_form}</div>
                        </td>
                        <td className="py-3 px-4 text-primary font-medium">
                          {med.sku}
                        </td>
                        <td className="py-3 px-4">
                          <span className={"font-bold py-0.5 px-2 rounded" + " " + (isLowStock ? "text-red-600" : "text-green-600") + " " + (isLowStock ? "bg-red-50" : "bg-green-50")}>
                            {med.total_stock} units
                          </span>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Reorder: {med.reorder_level} | {med.batch_count} batch(es)
                          </div>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          ₹{Number(med.unit_price).toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {med.earliest_expiry ? med.earliest_expiry.split('T')[0] : '—'}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={med.is_active ? 'ACTIVE' : 'INACTIVE'} />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex gap-1.5 justify-end">
                            <LightButton onClick={() => handleOpenDetailsModal(med)} className="py-[5px] px-[9px] text-xs">
                              🔍 View
                            </LightButton>
                            <LightButton onClick={() => handleOpenRestockModal(med)} className="py-[5px] px-[9px] text-xs">
                              📦 Restock
                            </LightButton>
                            <LightButton onClick={() => handleOpenEditModal(med)} className="py-[5px] px-[9px] text-xs">
                              ✏️ Edit
                            </LightButton>
                            <button onClick={() => handleToggleStatus(med)} className={"border rounded py-[5px] px-2 text-[11px] font-semibold cursor-pointer" + " " + (med.is_active ? "bg-rose-50" : "bg-green-50") + " " + (med.is_active ? "border-rose-200" : "border-green-200") + " " + (med.is_active ? "text-rose-600" : "text-green-600")}>
                              {med.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>;
            })}
                </tbody>
              </table>}

            {/* Pagination Footer */}
            {pagination.totalPages > 1 && <div className="py-3 px-[18px] border-t border-slate-200 flex justify-between items-center bg-slate-50 text-xs text-slate-500">
                <div>
                  Showing {medicines.length} of {pagination.total} medicines
                </div>
                <div className="flex gap-1.5">
                  <button disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))} className={"py-[5px] px-2.5 rounded border border-slate-300" + " " + (page <= 1 ? "bg-slate-100" : "bg-white") + " " + (page <= 1 ? "cursor-not-allowed" : "cursor-pointer")}>
                    Previous
                  </button>
                  <span className="py-[5px] px-2 font-semibold">
                    Page {page} of {pagination.totalPages}
                  </span>
                  <button disabled={page >= pagination.totalPages} onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))} className={"py-[5px] px-2.5 rounded border border-slate-300" + " " + (page >= pagination.totalPages ? "bg-slate-100" : "bg-white") + " " + (page >= pagination.totalPages ? "cursor-not-allowed" : "cursor-pointer")}>
                    Next
                  </button>
                </div>
              </div>}
          </AppCard>
        </>}

      {/* Stock Audit History Tab */}
      {activeTab === 'audit' && <AppCard className="p-0 overflow-hidden">
          {loadingAudit ? <div className="p-12 text-center text-slate-500">Loading audit records...</div> : transactions.length === 0 ? <div className="p-12 text-center text-slate-500">No stock transactions logged yet.</div> : <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 font-semibold">Date & Time</th>
                  <th className="py-3 px-4 font-semibold">Medicine</th>
                  <th className="py-3 px-4 font-semibold">Batch</th>
                  <th className="py-3 px-4 font-semibold">Action Type</th>
                  <th className="py-3 px-4 font-semibold">Quantity Change</th>
                  <th className="py-3 px-4 font-semibold">Stock Level (Before → After)</th>
                  <th className="py-3 px-4 font-semibold">Performed By</th>
                  <th className="py-3 px-4 font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx, idx) => <tr key={tx.id} className={(idx === transactions.length - 1 ? "border-b-0" : "border-b border-slate-100") + " " + (idx % 2 === 0 ? "bg-white" : "bg-slate-50")}>
                    <td className="py-3 px-4 text-slate-500">
                      {new Date(tx.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {tx.brand_name}
                    </td>
                    <td className="py-3 px-4 text-primary font-medium">
                      {tx.batch_number}
                    </td>
                    <td className="py-3 px-4">
                      <span className={"py-[3px] px-2 rounded text-[11px] font-bold" + " " + (tx.transaction_type === 'DISPENSED' ? "bg-red-50" : tx.transaction_type === 'INITIAL_STOCK' ? "bg-blue-50" : "bg-green-50") + " " + (tx.transaction_type === 'DISPENSED' ? "text-red-600" : tx.transaction_type === 'INITIAL_STOCK' ? "text-blue-700" : "text-green-700")}>
                        {tx.transaction_type}
                      </span>
                    </td>
                    <td className={"py-3 px-4 font-bold" + " " + (tx.quantity_change < 0 ? "text-red-600" : "text-green-600")}>
                      {tx.quantity_change > 0 ? `+${tx.quantity_change}` : tx.quantity_change}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {tx.quantity_before} → <strong>{tx.quantity_after}</strong>
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {tx.performed_by_name || 'System Staff'}
                    </td>
                    <td className="py-3 px-4 text-slate-500 max-w-[240px]">
                      {tx.notes || '—'}
                    </td>
                  </tr>)}
              </tbody>
            </table>}
        </AppCard>}

      {/* Add / Edit Medicine Modal */}
      {isAddModalOpen && <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="py-[18px] px-6 border-b border-slate-200 flex justify-between items-center">
              <h2 className="m-0 text-lg font-bold text-slate-900">
                {editingMedicine ? 'Edit Medicine Details' : 'Add New Medicine to Inventory'}
              </h2>
              <button onClick={() => setIsAddModalOpen(false)} className="border-0 bg-transparent text-xl text-slate-400 cursor-pointer">
                ✕
              </button>
            </div>

            <form onSubmit={handleAddOrEditSubmit} className="p-6">
              {modalError && <div className="py-2.5 px-3.5 bg-red-50 border border-red-200 text-red-800 rounded-md mb-4 text-xs">
                  ⚠️ {modalError}
                </div>}

              {/* Medicine Basic Info */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Brand Name <span className="text-red-500">*</span>
                  </label>
                  <input type="text" required placeholder="e.g. Paracetamol 500, Amlodipine 5mg" value={addFormData.brandName} onChange={e => setAddFormData({
                ...addFormData,
                brandName: e.target.value
              })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Generic / Chemical Name <span className="text-red-500">*</span>
                  </label>
                  <input type="text" required placeholder="e.g. Acetaminophen, Amlodipine Besylate" value={addFormData.genericName} onChange={e => setAddFormData({
                ...addFormData,
                genericName: e.target.value
              })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category <span className="text-red-500">*</span>
                  </label>
                  <select required value={addFormData.categoryId} onChange={e => setAddFormData({
                ...addFormData,
                categoryId: e.target.value
              })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm bg-white box-border">
                    <option value="">Select Category</option>
                    {categories.map(c => <option key={c.id} value={c.id}>
                        {c.name}
                      </option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Strength <span className="text-red-500">*</span>
                  </label>
                  <input type="text" required placeholder="e.g. 500mg, 10mg/5ml" value={addFormData.strength} onChange={e => setAddFormData({
                ...addFormData,
                strength: e.target.value
              })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Dosage Form <span className="text-red-500">*</span>
                  </label>
                  <select value={addFormData.dosageForm} onChange={e => setAddFormData({
                ...addFormData,
                dosageForm: e.target.value
              })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm bg-white box-border">
                    <option value="Tablet">Tablet</option>
                    <option value="Capsule">Capsule</option>
                    <option value="Syrup">Syrup</option>
                    <option value="Injection">Injection</option>
                    <option value="Ointment">Ointment / Gel</option>
                    <option value="Drops">Drops</option>
                    <option value="Inhaler">Inhaler</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Manufacturer / Brand
                  </label>
                  <input type="text" placeholder="e.g. Cipla, Sun Pharma, Abbott" value={addFormData.manufacturer} onChange={e => setAddFormData({
                ...addFormData,
                manufacturer: e.target.value
              })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Reorder Alert Level
                  </label>
                  <input type="number" min="1" placeholder="10" value={addFormData.reorderLevel} onChange={e => setAddFormData({
                ...addFormData,
                reorderLevel: e.target.value
              })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
                </div>
              </div>

              {/* Initial Batch Information (Only when creating) */}
              {!editingMedicine && <div className="mt-5 p-4 bg-slate-50 rounded-lg border border-slate-200">
                  <h4 className="mb-3 text-sm font-bold text-slate-900">
                    📦 Initial Inventory Batch Details
                  </h4>

                  <div className="grid grid-cols-2 gap-3.5 mb-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Batch Number <span className="text-red-500">*</span>
                      </label>
                      <input type="text" required placeholder="e.g. BATCH-2026-A1" value={addFormData.batchNumber} onChange={e => setAddFormData({
                  ...addFormData,
                  batchNumber: e.target.value
                })} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Expiry Date <span className="text-red-500">*</span>
                      </label>
                      <input type="date" required value={addFormData.expiryDate} onChange={e => setAddFormData({
                  ...addFormData,
                  expiryDate: e.target.value
                })} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Initial Stock Quantity <span className="text-red-500">*</span>
                      </label>
                      <input type="number" required min="0" placeholder="100" value={addFormData.quantity} onChange={e => setAddFormData({
                  ...addFormData,
                  quantity: e.target.value
                })} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Purchase Cost (₹)
                      </label>
                      <input type="number" step="0.01" min="0" placeholder="2.50" value={addFormData.purchasePrice} onChange={e => setAddFormData({
                  ...addFormData,
                  purchasePrice: e.target.value
                })} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Selling Price (₹) <span className="text-red-500">*</span>
                      </label>
                      <input type="number" required step="0.01" min="0.01" placeholder="6.00" value={addFormData.sellingPrice} onChange={e => setAddFormData({
                  ...addFormData,
                  sellingPrice: e.target.value
                })} className="w-full py-2 px-2.5 border border-slate-300 rounded-md text-xs box-border" />
                    </div>
                  </div>
                </div>}

              <div className="mt-5 flex items-center gap-2">
                <input type="checkbox" id="medActiveCheck" checked={addFormData.isActive} onChange={e => setAddFormData({
              ...addFormData,
              isActive: e.target.checked
            })} className="w-4 h-4 cursor-pointer" />
                <label htmlFor="medActiveCheck" className="text-xs text-slate-700 cursor-pointer">
                  Medicine is Active (Available for doctor prescriptions and dispensing)
                </label>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="py-[9px] px-4 rounded-md border border-slate-300 bg-white text-slate-600 text-sm font-semibold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className={"py-[9px] px-5 rounded-md border-0 bg-primary text-white text-sm font-semibold" + " " + (submitting ? "cursor-not-allowed" : "cursor-pointer")}>
                  {submitting ? 'Saving...' : editingMedicine ? 'Update Medicine' : 'Add to Inventory'}
                </button>
              </div>
            </form>
          </div>
        </div>}

      {/* Restock Batch Modal */}
      {isRestockModalOpen && restockMedicine && <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full shadow-2xl overflow-hidden">
            <div className="py-[18px] px-6 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h2 className="m-0 text-base font-bold text-slate-900">
                  📦 Restock Medicine Batch
                </h2>
                <div className="text-xs text-slate-500">{restockMedicine.brand_name} ({restockMedicine.strength})</div>
              </div>
              <button onClick={() => setIsRestockModalOpen(false)} className="border-0 bg-transparent text-xl text-slate-400 cursor-pointer">
                ✕
              </button>
            </div>

            <form onSubmit={handleRestockSubmit} className="p-6">
              {modalError && <div className="py-2.5 px-3.5 bg-red-50 border border-red-200 text-red-800 rounded-md mb-4 text-xs">
                  ⚠️ {modalError}
                </div>}

              <div className="mb-3.5">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Batch Number <span className="text-red-500">*</span>
                </label>
                <input type="text" required placeholder="e.g. BATCH-2026-B2" value={restockFormData.batchNumber} onChange={e => setRestockFormData({
              ...restockFormData,
              batchNumber: e.target.value
            })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
              </div>

              <div className="mb-3.5">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Expiry Date <span className="text-red-500">*</span>
                </label>
                <input type="date" required value={restockFormData.expiryDate} onChange={e => setRestockFormData({
              ...restockFormData,
              expiryDate: e.target.value
            })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
              </div>

              <div className="grid grid-cols-2 gap-3.5 mb-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Purchase Price (₹)
                  </label>
                  <input type="number" step="0.01" min="0" placeholder="2.50" value={restockFormData.purchasePrice} onChange={e => setRestockFormData({
                ...restockFormData,
                purchasePrice: e.target.value
              })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Selling Price (₹) <span className="text-red-500">*</span>
                  </label>
                  <input type="number" required step="0.01" min="0.01" placeholder="6.00" value={restockFormData.sellingPrice} onChange={e => setRestockFormData({
                ...restockFormData,
                sellingPrice: e.target.value
              })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
                </div>
              </div>

              <div className="mb-5">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Quantity to Add <span className="text-red-500">*</span>
                </label>
                <input type="number" required min="1" placeholder="e.g. 50" value={restockFormData.quantity} onChange={e => setRestockFormData({
              ...restockFormData,
              quantity: e.target.value
            })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
              </div>

              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setIsRestockModalOpen(false)} className="py-[9px] px-4 rounded-md border border-slate-300 bg-white text-slate-600 text-sm font-semibold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className={"py-[9px] px-5 rounded-md border-0 bg-primary text-white text-sm font-semibold" + " " + (submitting ? "cursor-not-allowed" : "cursor-pointer")}>
                  {submitting ? 'Stocking...' : 'Confirm Restock'}
                </button>
              </div>
            </form>
          </div>
        </div>}

      {/* View Batches & Details Modal */}
      {isDetailsModalOpen && <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-xl w-full max-h-[85vh] overflow-y-auto shadow-2xl">
            <div className="py-[18px] px-6 border-b border-slate-200 flex justify-between items-center">
              <h2 className="m-0 text-base font-bold text-slate-900">
                Medicine Inventory Batches
              </h2>
              <button onClick={() => setIsDetailsModalOpen(false)} className="border-0 bg-transparent text-xl text-slate-400 cursor-pointer">
                ✕
              </button>
            </div>

            <div className="p-6">
              {loadingDetails || !selectedMedicineDetails ? <div className="text-center p-[30px] text-slate-500">Loading batch records...</div> : <>
                  <div className="mb-5 p-3.5 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="text-lg font-bold text-slate-900">{selectedMedicineDetails.brand_name}</div>
                    <div className="text-xs text-slate-500">
                      Generic: {selectedMedicineDetails.generic_name} | Strength: {selectedMedicineDetails.strength} | Form: {selectedMedicineDetails.dosage_form}
                    </div>
                    <div className="text-xs text-primary mt-1 font-medium">
                      SKU: {selectedMedicineDetails.sku} | Total Available Stock: <strong>{selectedMedicineDetails.total_stock} units</strong>
                    </div>
                  </div>

                  <h4 className="mb-2.5 text-sm font-bold text-slate-900">
                    Active Batches in Hospital
                  </h4>

                  {selectedMedicineDetails.batches?.length === 0 ? <div className="text-slate-400 text-xs">No batches available for this medicine.</div> : <table className="w-full border-collapse text-left text-xs mb-5">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 text-slate-600">
                          <th className="py-2 px-3 font-semibold">Batch No.</th>
                          <th className="py-2 px-3 font-semibold">Expiry Date</th>
                          <th className="py-2 px-3 font-semibold">Unit Price</th>
                          <th className="py-2 px-3 font-semibold">Stock Units</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedMedicineDetails.batches.map(b => <tr key={b.id} className="border-b border-slate-100">
                            <td className="py-2 px-3 font-semibold text-primary">{b.batch_number}</td>
                            <td className="py-2 px-3">{b.expiry_date.split('T')[0]}</td>
                            <td className="py-2 px-3 font-semibold">₹{Number(b.unit_price).toFixed(2)}</td>
                            <td className={"py-2 px-3 font-bold" + " " + (b.quantity_in_stock > 0 ? "text-green-600" : "text-red-600")}>
                              {b.quantity_in_stock}
                            </td>
                          </tr>)}
                      </tbody>
                    </table>}

                  <div className="text-right">
                    <button onClick={() => setIsDetailsModalOpen(false)} className="py-2 px-4 rounded-md border border-slate-300 bg-white text-slate-600 text-xs font-semibold cursor-pointer">
                      Close
                    </button>
                  </div>
                </>}
            </div>
          </div>
        </div>}

      {/* Bill Receipt View Modal */}
      {selectedBillReceipt && <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-5">
          <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-7 shadow-2xl">
            <div className="flex justify-between items-start border-b border-slate-200 pb-4 mb-5">
              <div>
                <span className="text-xs font-bold text-primary uppercase">Official Pharmacy Invoice</span>
                <h3 className="mt-1 text-xl font-extrabold text-slate-900">
                  Bill #{selectedBillReceipt.bill_number}
                </h3>
                <span className="text-xs text-slate-500">
                  Date: {selectedBillReceipt.bill_date ? String(selectedBillReceipt.bill_date).replace('T', ' ').slice(0, 16) : 'N/A'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={selectedBillReceipt.payment_status} />
                <button onClick={() => setSelectedBillReceipt(null)} className="border-0 bg-slate-100 rounded-md py-1.5 px-2.5 cursor-pointer text-sm text-slate-500">
                  ✕
                </button>
              </div>
            </div>

            {/* Patient & Doctor Header */}
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg mb-5 text-xs">
              <div>
                <div className="text-[11px] text-slate-500 font-semibold uppercase">Patient Details</div>
                <div className="font-bold text-slate-900 mt-0.5">{selectedBillReceipt.patient_name}</div>
                <div className="text-slate-500">UHID: {selectedBillReceipt.patient_uhid}</div>
                {selectedBillReceipt.patient_phone && <div className="text-slate-500">Phone: {selectedBillReceipt.patient_phone}</div>}
              </div>
              <div>
                <div className="text-[11px] text-slate-500 font-semibold uppercase">Consulting Doctor</div>
                <div className="font-bold text-slate-900 mt-0.5">{selectedBillReceipt.doctor_name || 'N/A'}</div>
                <div className="text-slate-500">{selectedBillReceipt.doctor_specialization || 'Medical Specialist'}</div>
              </div>
            </div>

            {/* Medicine Items Table */}
            <h4 className="mb-2.5 text-sm font-bold text-slate-900">Dispensed Medicines</h4>
            <table className="w-full border-collapse text-left text-xs mb-5">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 text-slate-600 font-bold">
                  <th className="py-2 px-3">Medicine</th>
                  <th className="py-2 px-3">Batch</th>
                  <th className="py-2 px-3 text-center">Qty</th>
                  <th className="py-2 px-3 text-right">Price</th>
                  <th className="py-2 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {selectedBillReceipt.items?.map(item => <tr key={item.id} className="border-b border-slate-100">
                    <td className="py-2 px-3">
                      <div className="font-semibold text-slate-900">{item.brand_name}</div>
                      <div className="text-[11px] text-slate-500">{item.dosage_form} • {item.strength}</div>
                    </td>
                    <td className="py-2 px-3 text-slate-500">{item.batch_number}</td>
                    <td className="py-2 px-3 text-center font-bold">{item.quantity}</td>
                    <td className="py-2 px-3 text-right">₹{Number(item.unit_price).toFixed(2)}</td>
                    <td className="py-2 px-3 text-right font-bold text-slate-900">₹{Number(item.total_price).toFixed(2)}</td>
                  </tr>)}
              </tbody>
            </table>

            {/* Financial Summary */}
            <div className="flex justify-end mb-5">
              <div className="w-65 bg-slate-50 py-3.5 px-4 rounded-lg text-xs">
                <div className="flex justify-between mb-1.5 text-slate-500">
                  <span>Medicine Subtotal:</span>
                  <span>₹{Number(selectedBillReceipt.subtotal || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between mb-1.5 text-slate-500">
                  <span>GST (12%):</span>
                  <span>₹{Number(selectedBillReceipt.tax_amount || 0).toFixed(2)}</span>
                </div>
                {Number(selectedBillReceipt.discount_amount || 0) > 0 && <div className="flex justify-between mb-1.5 text-green-600">
                    <span>Discount:</span>
                    <span>-₹{Number(selectedBillReceipt.discount_amount).toFixed(2)}</span>
                  </div>}
                <div className="flex justify-between pt-2 border-t border-slate-300 font-extrabold text-sm text-slate-900">
                  <span>Total Payable:</span>
                  <span>₹{Number(selectedBillReceipt.net_amount || 0).toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Audit / Staff Info */}
            <div className="grid grid-cols-2 gap-3 text-xs text-slate-500 border-t border-slate-200 pt-3.5 mb-5">
              <div>
                <strong>Dispensed By:</strong> {selectedBillReceipt.dispensed_by_name || 'Counter Staff'}<br />
                <strong>Dispensed At:</strong> {selectedBillReceipt.dispensed_at ? String(selectedBillReceipt.dispensed_at).replace('T', ' ').slice(0, 16) : 'Pending'}
              </div>
              <div>
                <strong>Payment Method:</strong> {selectedBillReceipt.payment_method || 'CASH'}<br />
                <strong>Status:</strong> {selectedBillReceipt.payment_status}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex justify-between items-center">
              <button onClick={() => window.print()} className="py-[9px] px-4 rounded-md border border-primary bg-sky-50 text-primary font-semibold text-xs cursor-pointer flex items-center gap-1.5">
                <span>🖨️</span> Print Receipt
              </button>
              <button onClick={() => setSelectedBillReceipt(null)} className="py-[9px] px-[18px] rounded-md border border-slate-300 bg-white text-slate-600 font-semibold text-xs cursor-pointer">
                Close
              </button>
            </div>
          </div>
        </div>}

      {/* Record Refund Modal */}
      {isRefundModalOpen && <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-5">
          <div className="bg-white rounded-xl w-full max-w-[500px] p-7 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-200 pb-4 mb-5">
              <div>
                <h3 className="m-0 text-lg font-bold text-slate-900">Process Pharmacy Refund</h3>
                <span className="text-xs text-slate-500">Authorized Hospital Admin adjustment</span>
              </div>
              <button onClick={() => setIsRefundModalOpen(false)} className="border-0 bg-slate-100 rounded-md py-1.5 px-2.5 cursor-pointer text-sm text-slate-500">
                ✕
              </button>
            </div>

            {modalError && <div className="py-2.5 px-3.5 bg-red-50 border border-red-200 text-red-800 rounded-md mb-4 text-xs">
                ⚠️ {modalError}
              </div>}

            <form onSubmit={handleCreateRefundSubmit} className="flex flex-col gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pharmacy Bill ID *</label>
                <input type="number" required placeholder="e.g. 101" value={refundFormData.billId} onChange={e => setRefundFormData({
              ...refundFormData,
              billId: e.target.value
            })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Medicine ID *</label>
                <input type="number" required placeholder="e.g. 15" value={refundFormData.medicineId} onChange={e => setRefundFormData({
              ...refundFormData,
              medicineId: e.target.value
            })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity Refunded *</label>
                  <input type="number" min="1" required value={refundFormData.quantity} onChange={e => setRefundFormData({
                ...refundFormData,
                quantity: e.target.value
              })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Refund Amount (₹) *</label>
                  <input type="number" step="0.01" min="0.01" required placeholder="0.00" value={refundFormData.refundAmount} onChange={e => setRefundFormData({
                ...refundFormData,
                refundAmount: e.target.value
              })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Refund</label>
                <textarea rows="3" placeholder="Reason for return/refund request..." value={refundFormData.reason} onChange={e => setRefundFormData({
              ...refundFormData,
              reason: e.target.value
            })} className="w-full py-[9px] px-3 border border-slate-300 rounded-md text-sm box-border resize-y" />
              </div>

              <div className="flex justify-end gap-2.5 mt-2.5">
                <button type="button" onClick={() => setIsRefundModalOpen(false)} className="py-[9px] px-4 rounded-md border border-slate-300 bg-white text-slate-600 text-sm cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className={"py-[9px] px-[18px] rounded-md border-0 bg-red-600 text-white font-semibold text-sm" + " " + (submitting ? "cursor-not-allowed" : "cursor-pointer")}>
                  {submitting ? 'Recording...' : 'Process Refund'}
                </button>
              </div>
            </form>
          </div>
        </div>}
    </div>;
}