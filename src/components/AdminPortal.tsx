import { useState, useEffect, FormEvent } from 'react';
import { 
  ShieldAlert, LayoutDashboard, ShoppingBag, Plus, Edit2, Trash2, 
  Users, LogOut, DollarSign, Clock, RefreshCw, Layers, Check, X, Lock
} from 'lucide-react';
import { FoodItem, Order, Profile, OrderStatus } from '../types';

interface AdminPortalProps {
  adminToken: string | null;
  onAdminLoginSuccess: (token: string) => void;
  onAdminLogout: () => void;
}

export default function AdminPortal({
  adminToken,
  onAdminLoginSuccess,
  onAdminLogout
}: AdminPortalProps) {
  // Authentication fields
  const [pin, setPin] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Active Sidebar Tab
  const [activeTab, setActiveTab] = useState<'dashboard' | 'orders' | 'menu' | 'users'>('dashboard');

  // Stats & States
  const [stats, setStats] = useState<any>({
    totalOrders: 0,
    todayOrders: 0,
    pendingOrders: 0,
    totalUsers: 0,
    totalMenuItems: 0,
    totalEarnings: 0,
    recentOrders: []
  });

  const [orders, setOrders] = useState<Order[]>([]);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);

  // CRUD Modals / Forms
  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<FoodItem | null>(null);
  const [menuForm, setMenuForm] = useState({
    name: '',
    description: '',
    price: '',
    category: 'Rice & Curry',
    imageUrl: '',
    isAvailable: true
  });

  // Response inputs per order
  const [orderResponses, setOrderResponses] = useState<{ [orderId: string]: string }>({});

  const handleAdminAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!pin || !password) {
      setAuthError('Please fill in both PIN and Password.');
      return;
    }

    setLoggingIn(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin, password })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        onAdminLoginSuccess(data.token);
      } else {
        setAuthError(data.error || 'Invalid credentials.');
      }
    } catch (err) {
      setAuthError('Connection failure. Check backend server.');
    } finally {
      setLoggingIn(false);
    }
  };

  // Load Dashboard Data
  const loadDashboardStats = async () => {
    if (!adminToken) return;
    try {
      const res = await fetch('/api/admin/stats', {
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      const data = await res.json();
      if (data) {
        setStats(data);
      }
    } catch (err) {
      console.error('Error loading admin stats:', err);
    }
  };

  // Load Orders Data
  const loadOrders = async () => {
    if (!adminToken) return;
    try {
      const res = await fetch('/api/admin/orders', {
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      const data = await res.json();
      if (data.orders) {
        setOrders(data.orders);
        // Pre-populate response inputs
        const inputs: any = {};
        data.orders.forEach((o: Order) => {
          inputs[o.id] = o.adminResponse || '';
        });
        setOrderResponses(inputs);
      }
    } catch (err) {
      console.error('Error loading admin orders:', err);
    }
  };

  // Load Menu Data
  const loadMenu = async () => {
    if (!adminToken) return;
    try {
      const res = await fetch('/api/admin/menu', {
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      const data = await res.json();
      if (data.items) {
        setFoodItems(data.items);
      }
    } catch (err) {
      console.error('Error loading admin menu:', err);
    }
  };

  // Load Users Profiles
  const loadUsers = async () => {
    if (!adminToken) return;
    try {
      const res = await fetch('/api/admin/users', {
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      const data = await res.json();
      if (data.users) {
        setUsers(data.users);
      }
    } catch (err) {
      console.error('Error loading admin users:', err);
    }
  };

  // Fetch whenever active tab changes
  useEffect(() => {
    if (!adminToken) return;
    setLoading(true);
    
    const fetchPromises = [];
    if (activeTab === 'dashboard') fetchPromises.push(loadDashboardStats());
    if (activeTab === 'orders') fetchPromises.push(loadOrders());
    if (activeTab === 'menu') fetchPromises.push(loadMenu());
    if (activeTab === 'users') fetchPromises.push(loadUsers());

    Promise.all(fetchPromises).finally(() => setLoading(false));
  }, [adminToken, activeTab]);

  // Handle Order Status / Response updates
  const handleUpdateOrder = async (orderId: string, status: OrderStatus) => {
    if (!adminToken) return;
    const responseText = orderResponses[orderId] || '';
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify({ status, adminResponse: responseText })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        // Reload locally
        loadOrders();
        // Custom short indicator
        alert(`Order #${orderId} successfully updated!`);
      }
    } catch (err) {
      console.error('Failed to update order:', err);
    }
  };

  // Toggle user ban
  const handleToggleUserBan = async (userId: string, currentBanStatus: boolean) => {
    if (!adminToken) return;
    try {
      const res = await fetch(`/api/admin/users/${userId}/ban`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify({ isBanned: !currentBanStatus })
      });
      if (res.ok) {
        loadUsers();
      }
    } catch (err) {
      console.error('Failed to toggle ban:', err);
    }
  };

  // Delete User Profile
  const handleDeleteUserProfile = async (userId: string) => {
    if (!adminToken || !confirm('Are you absolutely sure you want to delete this user profile? This will log them out and remove their credentials.')) return;
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      if (res.ok) {
        loadUsers();
      }
    } catch (err) {
      console.error('Failed to delete user:', err);
    }
  };

  // Add / Edit Food item submits
  const handleMenuFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;

    const payload = {
      name: menuForm.name,
      description: menuForm.description,
      price: menuForm.price,
      category: menuForm.category,
      imageUrl: menuForm.imageUrl,
      isAvailable: menuForm.isAvailable
    };

    try {
      const url = editingItem ? `/api/admin/menu/${editingItem.id}` : '/api/admin/menu';
      const method = editingItem ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setMenuModalOpen(false);
        setEditingItem(null);
        setMenuForm({ name: '', description: '', price: '', category: 'Rice & Curry', imageUrl: '', isAvailable: true });
        loadMenu();
      }
    } catch (err) {
      console.error('Failed to save menu item:', err);
    }
  };

  const handleEditClick = (item: FoodItem) => {
    setEditingItem(item);
    setMenuForm({
      name: item.name,
      description: item.description || '',
      price: item.price.toString(),
      category: item.category,
      imageUrl: item.imageUrl || '',
      isAvailable: item.isAvailable
    });
    setMenuModalOpen(true);
  };

  const handleDeleteMenuItem = async (itemId: string) => {
    if (!adminToken || !confirm('Are you sure you want to delete this dish from the database?')) return;
    try {
      const res = await fetch(`/api/admin/menu/${itemId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      if (res.ok) {
        loadMenu();
      }
    } catch (err) {
      console.error('Failed to delete item:', err);
    }
  };

  const openNewItemModal = () => {
    setEditingItem(null);
    setMenuForm({ name: '', description: '', price: '', category: 'Rice & Curry', imageUrl: '', isAvailable: true });
    setMenuModalOpen(true);
  };


  // --- 1. RENDER AUTHENTICATION VIEW IF NOT SIGNED IN ---
  if (!adminToken) {
    return (
      <div className="max-w-md mx-auto py-16 px-4">
        <div className="bg-stone-900 text-white p-6 sm:p-8 rounded-2xl border border-stone-800 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <span className="text-4xl">🔑</span>
            <h1 className="text-xl font-serif font-bold tracking-tight">Admin Portal Gate</h1>
            <p className="text-stone-400 text-xs">
              Secure staff verification. Provide admin PIN & key to gain access.
            </p>
          </div>

          {authError && (
            <div className="bg-red-950/80 border border-red-900 text-red-200 p-3 rounded-xl text-xs font-semibold">
              ⚠️ {authError}
            </div>
          )}

          <form onSubmit={handleAdminAuthSubmit} className="space-y-4 text-stone-900">
            {/* PIN */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-stone-300 flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-stone-400" /> Admin PIN (4-digits)
              </label>
              <input
                type="password"
                required
                maxLength={4}
                placeholder="0000"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                className="w-full text-center tracking-widest text-lg font-mono font-bold bg-white/10 text-white border border-white/20 rounded-xl p-3 focus:outline-none focus:border-amber-400"
              />
            </div>

            {/* Password */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-stone-300 flex items-center gap-1">
                🔑 Master Password
              </label>
              <input
                type="password"
                required
                placeholder="PahariRestora-xxxx"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-white/10 text-white border border-white/20 rounded-xl p-3 text-xs font-mono focus:outline-none focus:border-amber-400"
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-stone-950 text-xs font-bold py-3.5 rounded-xl cursor-pointer shadow-md transition-all"
            >
              {loggingIn ? 'Verifying Admin Authority...' : 'Log In as Administrator'}
            </button>
          </form>

          <div className="bg-white/5 border border-white/10 rounded-xl p-3.5 text-[10px] font-mono text-stone-500 leading-relaxed text-center">
            🔒 Protected Area | Port IP Logs Logged
          </div>
        </div>
      </div>
    );
  }

  // --- 2. RENDER MAIN ADMINISTRATOR PORTAL SYSTEM ---
  return (
    <div className="grid lg:grid-cols-12 gap-8 pb-20 items-start">
      {/* Sidebar Navigation */}
      <aside className="lg:col-span-3 bg-white border border-stone-200/85 rounded-2xl p-4 space-y-5 shadow-xs">
        <div className="flex items-center gap-2 border-b border-stone-100 pb-4">
          <ShieldAlert className="w-5.5 h-5.5 text-red-600 animate-pulse" />
          <div className="flex flex-col">
            <span className="font-sans font-bold text-sm text-stone-800">Admin Control Room</span>
            <span className="text-[9px] font-mono font-semibold uppercase text-stone-400">Pahari Restora logs</span>
          </div>
        </div>

        <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'dashboard'
                ? 'bg-emerald-800 border-emerald-800 text-white shadow-xs'
                : 'bg-stone-50 border-stone-100 text-stone-600 hover:bg-stone-100'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            Admin Dashboard
          </button>

          <button
            onClick={() => setActiveTab('orders')}
            className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'orders'
                ? 'bg-emerald-800 border-emerald-800 text-white shadow-xs'
                : 'bg-stone-50 border-stone-100 text-stone-600 hover:bg-stone-100'
            }`}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            Orders Management
          </button>

          <button
            onClick={() => setActiveTab('menu')}
            className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'menu'
                ? 'bg-emerald-800 border-emerald-800 text-white shadow-xs'
                : 'bg-stone-50 border-stone-100 text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            Menu Items CRUD
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'users'
                ? 'bg-emerald-800 border-emerald-800 text-white shadow-xs'
                : 'bg-stone-50 border-stone-100 text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            Users Management
          </button>


        </nav>

        <button
          onClick={onAdminLogout}
          className="w-full bg-red-50 hover:bg-red-100 border border-red-100 text-red-700 font-sans font-semibold text-xs py-2.5 rounded-xl cursor-pointer transition-colors flex items-center justify-center gap-1.5"
        >
          <LogOut className="w-4 h-4" />
          Logout Admin Panel
        </button>
      </aside>

      {/* Main Content Area */}
      <main className="lg:col-span-9 space-y-8 bg-white border border-stone-200/80 rounded-2xl p-5 sm:p-6 shadow-xs min-h-[500px]">
        {loading && (
          <div className="flex items-center gap-1.5 text-xs text-stone-400 font-mono animate-pulse">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-800" />
            <span>Synchronizing administrative database...</span>
          </div>
        )}

        {/* --- VIEW 1: ADMIN DASHBOARD --- */}
        {activeTab === 'dashboard' && (
          <div className="space-y-8 animate-fade-in">
            <div className="border-b border-stone-100 pb-4">
              <h2 className="text-xl font-serif font-bold text-stone-900">Today's Restaurant Activity</h2>
              <p className="text-stone-500 text-xs mt-0.5">Summary of customer accounts and orders transactions.</p>
            </div>

            {/* Grid stats */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-stone-50 p-4 border border-stone-200/50 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-stone-400">
                  <span className="text-[10px] font-mono uppercase tracking-widest font-bold">Total Earnings</span>
                  <DollarSign className="w-4.5 h-4.5 text-emerald-800" />
                </div>
                <h3 className="text-2xl font-bold font-mono text-stone-900">৳{stats.totalEarnings}</h3>
                <p className="text-[10px] text-stone-400">Excluding cancelled orders</p>
              </div>

              <div className="bg-stone-50 p-4 border border-stone-200/50 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-stone-400">
                  <span className="text-[10px] font-mono uppercase tracking-widest font-bold">Pending Orders</span>
                  <Clock className="w-4.5 h-4.5 text-amber-500 animate-pulse" />
                </div>
                <h3 className="text-2xl font-bold font-mono text-stone-900">{stats.pendingOrders}</h3>
                <p className="text-[10px] text-stone-400">Awaiting kitchen confirmation</p>
              </div>

              <div className="bg-stone-50 p-4 border border-stone-200/50 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-stone-400">
                  <span className="text-[10px] font-mono uppercase tracking-widest font-bold">Active Guests</span>
                  <Users className="w-4.5 h-4.5 text-blue-600" />
                </div>
                <h3 className="text-2xl font-bold font-mono text-stone-900">{stats.totalUsers}</h3>
                <p className="text-[10px] text-stone-400">Registered profile accounts</p>
              </div>

              <div className="bg-stone-50 p-4 border border-stone-200/50 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-stone-400">
                  <span className="text-[10px] font-mono uppercase tracking-widest font-bold">Menu Dishes</span>
                  <Layers className="w-4.5 h-4.5 text-purple-600" />
                </div>
                <h3 className="text-2xl font-bold font-mono text-stone-900">{stats.totalMenuItems}</h3>
                <p className="text-[10px] text-stone-400">Available food catalog sizes</p>
              </div>
            </div>

            {/* Recent Orders in Dashboard */}
            <div className="space-y-4">
              <h3 className="font-serif font-bold text-stone-900 text-sm">Most Recent Orders</h3>
              <div className="border border-stone-200/70 rounded-xl overflow-hidden divide-y divide-stone-100">
                {stats.recentOrders && stats.recentOrders.length === 0 ? (
                  <p className="p-6 text-center text-xs text-stone-400 font-mono">No recent orders registered today.</p>
                ) : (
                  stats.recentOrders.map((o: Order) => (
                    <div key={o.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-stone-50 transition-colors">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-emerald-800">#{o.id}</span>
                          <span className="text-stone-400">|</span>
                          <span className="font-semibold text-stone-700">{o.userName}</span>
                        </div>
                        <p className="text-[10px] text-stone-400 font-mono">Total paid: ৳{o.totalAmount} | Items count: {o.items.length}</p>
                      </div>
                      <span className="px-2.5 py-1 text-[10px] font-bold rounded-lg border uppercase tracking-wider bg-amber-50 border-amber-200 text-amber-800">
                        {o.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* --- VIEW 2: ORDERS MANAGEMENT PANEL --- */}
        {activeTab === 'orders' && (
          <div className="space-y-8 animate-fade-in">
            <div className="border-b border-stone-100 pb-4">
              <h2 className="text-xl font-serif font-bold text-stone-900">Orders Dispatch Board</h2>
              <p className="text-stone-500 text-xs mt-0.5">Track active transactions and communicate delivery status with customers.</p>
            </div>

            {orders.length === 0 ? (
              <div className="text-center py-16 text-stone-400 space-y-2">
                <span className="text-4xl">📦</span>
                <p className="text-xs font-mono">No customer food orders found in logs.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {orders.map((o) => (
                  <div key={o.id} className="border border-stone-200 rounded-xl p-5 space-y-4 hover:border-emerald-800/30 transition-all">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-stone-100 pb-3">
                      <div className="space-y-0.5 text-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-emerald-800 font-mono text-sm">Order #{o.id}</span>
                          <span className="text-stone-300">|</span>
                          <span className="font-semibold text-stone-700">{o.userName} ({o.userMobile})</span>
                        </div>
                        <p className="text-[10px] text-stone-400 font-mono">Placed on: {new Date(o.createdAt).toLocaleString()}</p>
                      </div>

                      {/* Status select dropdown */}
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-stone-400 font-bold uppercase">Status:</span>
                        <select
                          value={o.status}
                          onChange={(e) => handleUpdateOrder(o.id, e.target.value as OrderStatus)}
                          className="border border-stone-200 rounded-lg p-1.5 text-xs font-semibold focus:outline-none focus:border-emerald-850 bg-stone-50 cursor-pointer"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Confirmed">Confirmed</option>
                          <option value="Preparing">Preparing</option>
                          <option value="On the Way">On the Way</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </div>
                    </div>

                    {/* Receipt breakdown */}
                    <div className="grid md:grid-cols-12 gap-5 text-xs">
                      {/* Items */}
                      <div className="md:col-span-6 space-y-2">
                        <span className="text-[10px] font-mono text-stone-400 font-bold uppercase tracking-wider block">Items Ordered</span>
                        <ul className="space-y-1">
                          {o.items.map((i: any) => (
                            <li key={i.id} className="flex justify-between font-mono bg-stone-50/50 px-2 py-1.5 rounded-lg text-[11px]">
                              <span>{i.name} (x{i.qty})</span>
                              <span className="font-bold">৳{i.price * i.qty}</span>
                            </li>
                          ))}
                        </ul>
                        <div className="flex justify-between border-t border-stone-100 pt-2 font-bold font-mono">
                          <span>Grand Total:</span>
                          <span className="text-emerald-800 text-sm">৳{o.totalAmount}</span>
                        </div>
                      </div>

                      {/* Delivery Detail */}
                      <div className="md:col-span-6 space-y-2 bg-stone-50 p-3 rounded-lg border border-stone-200/50">
                        <span className="text-[10px] font-mono text-stone-400 font-bold uppercase tracking-wider block">Delivery Address</span>
                        <p className="font-sans leading-relaxed text-stone-600">{o.deliveryAddress}</p>
                        
                        {/* Custom admin response box */}
                        <div className="space-y-1.5 pt-3 border-t border-stone-100">
                          <label className="text-[10px] font-mono text-stone-400 font-bold uppercase tracking-wider block">Admin Dispatch Note</label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              placeholder="E.g. Delivering in 10 mins..."
                              value={orderResponses[o.id] || ''}
                              onChange={(e) => setOrderResponses({ ...orderResponses, [o.id]: e.target.value })}
                              className="flex-1 border border-stone-200 rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:border-emerald-800 bg-white"
                            />
                            <button
                              onClick={() => handleUpdateOrder(o.id, o.status)}
                              className="bg-emerald-800 hover:bg-emerald-950 text-white px-2.5 py-1 rounded-lg font-semibold text-xs transition-colors cursor-pointer"
                              title="Save note"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* --- VIEW 3: MENU ITEMS CRUD MANAGER --- */}
        {activeTab === 'menu' && (
          <div className="space-y-8 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-4">
              <div className="space-y-0.5">
                <h2 className="text-xl font-serif font-bold text-stone-900">Food Catalog Management</h2>
                <p className="text-stone-500 text-xs">Create, edit, toggle availability, and remove catalog dishes.</p>
              </div>

              <button
                onClick={openNewItemModal}
                className="inline-flex items-center gap-1 bg-amber-500 hover:bg-amber-600 text-stone-950 font-sans font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" /> Add New Dish Item
              </button>
            </div>

            {/* Menu items table */}
            <div className="border border-stone-200/80 rounded-xl overflow-hidden shadow-xs overflow-x-auto">
              <table className="w-full text-left text-xs divide-y divide-stone-200">
                <thead className="bg-stone-50 font-mono text-stone-400 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="p-3.5 pl-5">Dish details</th>
                    <th className="p-3.5">Category</th>
                    <th className="p-3.5">Price</th>
                    <th className="p-3.5">Available</th>
                    <th className="p-3.5 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {foodItems.map((item) => (
                    <tr key={item.id} className="hover:bg-stone-50/50 transition-colors">
                      <td className="p-3.5 pl-5 flex items-center gap-3 min-w-[200px]">
                        <img 
                          src={item.imageUrl} 
                          alt={item.name} 
                          className="w-10 h-10 rounded-lg object-cover bg-stone-100"
                          referrerPolicy="no-referrer"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-stone-800 truncate">{item.name}</p>
                          <p className="text-[10px] text-stone-400 truncate max-w-[200px]">{item.description}</p>
                        </div>
                      </td>
                      <td className="p-3.5">
                        <span className="bg-stone-100 text-stone-700 px-2.5 py-1 rounded-md font-mono text-[10px]">
                          {item.category}
                        </span>
                      </td>
                      <td className="p-3.5 font-bold font-mono text-amber-600 text-sm">৳{item.price}</td>
                      <td className="p-3.5">
                        <span className={`inline-flex items-center h-5 px-2 rounded-full text-[10px] font-bold ${
                          item.isAvailable ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'
                        }`}>
                          {item.isAvailable ? 'Yes' : 'No'}
                        </span>
                      </td>
                      <td className="p-3.5 pr-5 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => handleEditClick(item)}
                          className="p-1.5 rounded-lg border border-stone-200 text-stone-500 hover:text-emerald-800 hover:bg-emerald-50 transition-colors cursor-pointer inline-flex"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteMenuItem(item.id)}
                          className="p-1.5 rounded-lg border border-stone-200 text-stone-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer inline-flex"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* MODAL WINDOW FOR ADD/EDIT DISH */}
            {menuModalOpen && (
              <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
                <div onClick={() => setMenuModalOpen(false)} className="absolute inset-0 bg-stone-900/60 backdrop-blur-xs" />
                
                <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl p-6 sm:p-8 max-w-lg w-full relative z-10 space-y-6">
                  <h3 className="text-lg font-serif font-bold text-stone-900 border-b border-stone-100 pb-3">
                    {editingItem ? `Edit Dish: ${editingItem.name}` : 'Add New Gourmet Dish'}
                  </h3>

                  <form onSubmit={handleMenuFormSubmit} className="space-y-4">
                    {/* Name */}
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-700">Dish Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="E.g. Spicy Grilled Chicken Platter"
                        value={menuForm.name}
                        onChange={(e) => setMenuForm({ ...menuForm, name: e.target.value })}
                        className="w-full border border-stone-200 rounded-xl p-3 text-xs font-sans focus:outline-none focus:border-emerald-800"
                      />
                    </div>

                    {/* Category */}
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-700">Category *</label>
                      <select
                        value={menuForm.category}
                        onChange={(e) => setMenuForm({ ...menuForm, category: e.target.value })}
                        className="w-full border border-stone-200 rounded-xl p-3 text-xs bg-stone-50 focus:outline-none focus:border-emerald-850"
                      >
                        <option value="Rice & Curry">Rice & Curry</option>
                        <option value="Main Course">Main Course</option>
                        <option value="Grilled">Grilled</option>
                        <option value="Bangladeshi Specials">Bangladeshi Specials</option>
                        <option value="Drinks">Drinks</option>
                        <option value="Snacks">Snacks</option>
                      </select>
                    </div>

                    {/* Price */}
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-700">Price in Taka (৳) *</label>
                      <input
                        type="number"
                        required
                        placeholder="E.g. 250"
                        value={menuForm.price}
                        onChange={(e) => setMenuForm({ ...menuForm, price: e.target.value })}
                        className="w-full border border-stone-200 rounded-xl p-3 text-xs font-mono focus:outline-none focus:border-emerald-800"
                      />
                    </div>

                    {/* Image URL */}
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-700">Image URL</label>
                      <input
                        type="url"
                        placeholder="E.g. https://images.unsplash.com/photo-..."
                        value={menuForm.imageUrl}
                        onChange={(e) => setMenuForm({ ...menuForm, imageUrl: e.target.value })}
                        className="w-full border border-stone-200 rounded-xl p-3 text-xs font-mono focus:outline-none focus:border-emerald-800"
                      />
                    </div>

                    {/* Description */}
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-700">Description</label>
                      <textarea
                        rows={3}
                        placeholder="Ingredients, spice level, serving suggestions..."
                        value={menuForm.description}
                        onChange={(e) => setMenuForm({ ...menuForm, description: e.target.value })}
                        className="w-full border border-stone-200 rounded-xl p-3 text-xs font-sans focus:outline-none focus:border-emerald-800"
                      />
                    </div>

                    {/* Available toggle */}
                    <div className="flex items-center gap-2.5 pt-2">
                      <input
                        type="checkbox"
                        id="isAvailableCheckbox"
                        checked={menuForm.isAvailable}
                        onChange={(e) => setMenuForm({ ...menuForm, isAvailable: e.target.checked })}
                        className="rounded border-stone-300 text-emerald-800 focus:ring-emerald-800 cursor-pointer h-4 w-4"
                      />
                      <label htmlFor="isAvailableCheckbox" className="text-xs font-semibold text-stone-700 cursor-pointer">
                        Currently Available for Ordering
                      </label>
                    </div>

                    {/* Modal footer buttons */}
                    <div className="grid grid-cols-2 gap-3 pt-4 border-t border-stone-100">
                      <button
                        type="button"
                        onClick={() => setMenuModalOpen(false)}
                        className="border border-stone-200 text-stone-600 font-semibold py-2.5 rounded-xl hover:bg-stone-50 cursor-pointer text-xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="bg-emerald-800 hover:bg-emerald-900 text-white font-semibold py-2.5 rounded-xl cursor-pointer text-xs shadow-xs"
                      >
                        {editingItem ? 'Save Updates' : 'Add to Catalog'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* --- VIEW 4: USERS PROFILES LIST MANAGER --- */}
        {activeTab === 'users' && (
          <div className="space-y-8 animate-fade-in">
            <div className="border-b border-stone-100 pb-4">
              <h2 className="text-xl font-serif font-bold text-stone-900">Registered Users Directory</h2>
              <p className="text-stone-500 text-xs mt-0.5">Audit profiles, issue suspension ban blocks, or remove user records.</p>
            </div>

            {users.length === 0 ? (
              <p className="text-center py-12 text-stone-400 text-xs font-mono">No active registered user accounts detected.</p>
            ) : (
              <div className="border border-stone-200/80 rounded-xl overflow-hidden shadow-xs overflow-x-auto">
                <table className="w-full text-left text-xs divide-y divide-stone-200">
                  <thead className="bg-stone-50 font-mono text-stone-400 uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="p-3.5 pl-5">Guest details</th>
                      <th className="p-3.5">Mobile</th>
                      <th className="p-3.5">Joined date</th>
                      <th className="p-3.5">Account Status</th>
                      <th className="p-3.5 pr-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {users.map((usr) => (
                      <tr key={usr.id} className="hover:bg-stone-50/50 transition-colors">
                        <td className="p-3.5 pl-5 min-w-[150px]">
                          <p className="font-bold text-stone-800">{usr.name}</p>
                          <p className="text-[10px] text-stone-400 font-mono">{usr.email}</p>
                        </td>
                        <td className="p-3.5 font-mono text-stone-600">{usr.mobile}</td>
                        <td className="p-3.5 text-stone-500 font-mono text-[10px]">
                          {new Date(usr.createdAt).toLocaleDateString()}
                        </td>
                        <td className="p-3.5">
                          <span className={`inline-flex items-center h-5 px-2 rounded-full text-[10px] font-bold ${
                            usr.isBanned 
                              ? 'bg-red-50 text-red-800 border border-red-200' 
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}>
                            {usr.isBanned ? '🔴 Suspended' : '🟢 Active'}
                          </span>
                        </td>
                        <td className="p-3.5 pr-5 text-right space-x-2 whitespace-nowrap">
                          {/* Ban Toggle Button */}
                          <button
                            onClick={() => handleToggleUserBan(usr.id, usr.isBanned)}
                            className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-bold transition-all cursor-pointer ${
                              usr.isBanned
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
                            }`}
                          >
                            {usr.isBanned ? 'Unban Block' : 'Issue Ban block'}
                          </button>

                          {/* Delete profile completely */}
                          <button
                            onClick={() => handleDeleteUserProfile(usr.id)}
                            className="p-1.5 rounded-lg border border-stone-200 text-stone-400 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer inline-flex"
                            title="Delete User Record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}


      </main>
    </div>
  );
}
