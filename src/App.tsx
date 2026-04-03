import React, { useState, useEffect, createContext, useContext, Component, ErrorInfo, ReactNode } from 'react';
import { 
  auth, db 
} from './firebase';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut,
  User
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  getDocs,
  setDoc, 
  collection, 
  onSnapshot, 
  query, 
  where, 
  orderBy,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  getDocFromServer
} from 'firebase/firestore';
import { 
  Monitor, 
  Mail, 
  Globe, 
  Search, 
  Settings, 
  LogOut, 
  Plus, 
  Send, 
  Inbox, 
  Trash2, 
  ChevronLeft, 
  ChevronRight, 
  RotateCcw, 
  Home,
  ShieldCheck,
  ShieldAlert,
  Layout,
  ExternalLink,
  Menu,
  Grid3X3,
  X,
  User as UserIcon,
  AlertTriangle,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserProfile, InternalEmail, HostedSite, Micronation, IndexInfo } from './types';

// --- Firestore Error Handling ---
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// --- Error Boundary ---
interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState;
  public props: ErrorBoundaryProps;
  
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
    this.props = props;
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let errorMessage = "Something went wrong.";
      try {
        const parsed = JSON.parse(this.state.error?.message || "");
        if (parsed.error) errorMessage = parsed.error;
      } catch (e) {}

      return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-red-500/50 rounded-2xl p-8 max-w-md w-full text-center">
            <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">System Error</h2>
            <p className="text-slate-400 mb-6">{errorMessage}</p>
            <button 
              onClick={() => window.location.reload()}
              className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded-lg transition-colors"
            >
              Restart OS
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// --- Context ---
interface MicroNationalContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
}

const MicroNationalContext = createContext<MicroNationalContextType>({
  user: null,
  profile: null,
  loading: true,
  isAdmin: false,
});

const useMicroNational = () => useContext(MicroNationalContext);

// --- Components ---

function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        if (!email.endsWith('@micro.national')) {
          throw new Error('Email must end with @micro.national');
        }
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        
        const role = (email === 'mainosalvi@gmail.com' || email === 'auralisrepublic@micro.national') ? 'admin' : 'user';
        
        const profile: UserProfile = {
          uid: user.uid,
          email: email,
          displayName: displayName || 'MICRONACIONAL Citizen',
          role: role as 'admin' | 'user',
          createdAt: new Date().toISOString(),
        };

        try {
          await setDoc(doc(db, 'users', user.uid), profile);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        }
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden font-sans">
      {/* Background Image */}
      <div className="absolute inset-0 z-0">
        <img 
          src="https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=2072&auto=format&fit=crop" 
          alt="Background" 
          className="w-full h-full object-cover blur-[2px] brightness-[0.3]"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-slate-950/40" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="w-full max-w-md bg-slate-900/60 backdrop-blur-xl border border-white/10 rounded-3xl p-10 shadow-2xl relative z-10"
      >
        <div className="flex justify-center mb-8">
          <div className="p-4 bg-blue-600 rounded-2xl shadow-2xl shadow-blue-500/40">
            <ShieldCheck className="w-12 h-12 text-white" />
          </div>
        </div>
        
        <h1 className="text-4xl font-black text-white text-center mb-2 tracking-tight">MICRONACIONAL</h1>
        <p className="text-slate-400 text-center mb-10 font-medium tracking-wide uppercase text-xs">
          {isLogin ? 'MICRONACIONAL Authentication' : 'MICRONACIONAL Registration'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          {!isLogin && (
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Display Name</label>
              <input 
                type="text" 
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full bg-slate-950/50 border border-slate-700/50 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-700"
                placeholder="MICRONACIONAL Name"
                required
              />
            </div>
          )}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Network ID (Email)</label>
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-slate-950/50 border border-slate-700/50 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-700"
              placeholder="user@micro.national"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Access Key (Password)</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-slate-950/50 border border-slate-700/50 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-700"
              placeholder="••••••••"
              required
            />
          </div>

          {error && (
            <motion.div 
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs font-medium flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4" />
              {error}
            </motion.div>
          )}

          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 rounded-xl transition-all shadow-xl shadow-blue-600/20 disabled:opacity-50 active:scale-[0.98]"
          >
            {loading ? (
              <div className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Verifying...</span>
              </div>
            ) : isLogin ? 'Access MICRONACIONAL System' : 'Initialize MICRONACIONAL ID'}
          </button>
        </form>

        <div className="mt-8 text-center">
          <button 
            onClick={() => setIsLogin(!isLogin)}
            className="text-slate-500 hover:text-blue-400 text-xs font-bold uppercase tracking-widest transition-colors"
          >
            {isLogin ? "Request MICRONACIONAL ID" : "Already have an ID? Sign In"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// --- Main OS Component ---

function OS() {
  const { profile, isAdmin } = useMicroNational();
  const [activeApp, setActiveApp] = useState<string | null>('browser');
  const [isBooting, setIsBooting] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setIsBooting(false), 2500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (isAdmin && profile) {
      const seedHome = async () => {
        const homeRef = doc(db, 'sites', 'home.micro.national');
        const homeSnap = await getDoc(homeRef);
        if (!homeSnap.exists()) {
          await setDoc(homeRef, {
            domain: 'home.micro.national',
            title: 'MicroNational Portal',
            html: `
              <div style="font-family: sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; color: #1e293b;">
                <h1 style="font-size: 3rem; color: #2563eb; margin-bottom: 20px;">Welcome to the Network</h1>
                <p style="font-size: 1.25rem; line-height: 1.6; color: #475569;">
                  This is the official portal of the MicroNational network. 
                  Browse sites using the address bar above, or use <b>MicroSearch</b> to discover new nations.
                </p>
                <div style="margin-top: 40px; padding: 20px; background: #f1f5f9; border-radius: 12px;">
                  <h3 style="margin-top: 0;">Quick Links</h3>
                  <ul style="list-style: none; padding: 0;">
                    <li style="margin-bottom: 10px;">🌐 <b>Explore:</b> Use the Search app to find allies.</li>
                    <li style="margin-bottom: 10px;">📧 <b>Connect:</b> Send an internal email to other citizens.</li>
                    <li style="margin-bottom: 10px;">🛠️ <b>Build:</b> Admins can host new sites in the Admin panel.</li>
                  </ul>
                </div>
              </div>
            `,
            ownerUid: profile.uid,
            createdAt: new Date().toISOString()
          });
        }
      };
      seedHome();
    }
  }, [isAdmin, profile]);

  if (isBooting) {
    return (
      <div className="h-screen w-screen bg-slate-950 flex flex-col items-center justify-center font-sans">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center gap-8"
        >
          <div className="w-24 h-24 bg-blue-600 rounded-3xl flex items-center justify-center shadow-2xl shadow-blue-500/20">
            <Globe className="w-12 h-12 text-white" />
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-bold text-white tracking-widest uppercase mb-2">MICRONACIONAL</h1>
            <p className="text-slate-500 text-sm font-mono">Secure Kernel v3.1.0</p>
          </div>
          <div className="w-64 h-1 bg-slate-800 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: '100%' }}
              transition={{ duration: 2, ease: "easeInOut" }}
              className="h-full bg-blue-500"
            />
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen bg-slate-950 overflow-hidden flex flex-col font-sans relative">
      {/* Wallpaper / Background */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-950 to-blue-950 opacity-50" />
      
      {/* Windows Container */}
      <AnimatePresence mode="wait">
        {activeApp && (
          <motion.div
            key={activeApp}
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="absolute inset-0 bg-slate-900 z-40 overflow-hidden flex flex-col"
          >
            {/* Window Content */}
            <div className="flex-1 overflow-auto bg-slate-900">
              {activeApp === 'browser' && <BrowserApp onNavigate={(app) => setActiveApp(app)} />}
              {activeApp === 'mail' && <MailApp onNavigate={(app) => setActiveApp(app)} />}
              {activeApp === 'admin' && <AdminApp onNavigate={(app) => setActiveApp(app)} />}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// --- Browser App ---

function BrowserApp({ onNavigate }: { onNavigate: (app: string) => void }) {
  const { profile, isAdmin } = useMicroNational();
  const [url, setUrl] = useState('home.micro.national');
  const [currentSite, setCurrentSite] = useState<HostedSite | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isAppsOpen, setIsAppsOpen] = useState(false);
  const [view, setView] = useState<'web' | 'search'>('web');
  const [searchResults, setSearchResults] = useState<Micronation[]>([]);
  const [indexSearchResults, setIndexSearchResults] = useState<IndexInfo[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [indexInfo, setIndexInfo] = useState<IndexInfo[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'index_info'), orderBy('order', 'asc'));
    return onSnapshot(q, (snapshot) => {
      setIndexInfo(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as IndexInfo)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'index_info');
    });
  }, []);

  const performSearch = async (queryStr: string) => {
    setLoading(true);
    setView('search');
    setSearchTerm(queryStr);
    setUrl(queryStr);
    try {
      const snapshot = await getDocs(collection(db, 'micronations'));
      const all = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Micronation));
      const filtered = all.filter(m => 
        m.name.toLowerCase().includes(queryStr.toLowerCase()) ||
        m.description.toLowerCase().includes(queryStr.toLowerCase()) ||
        m.tags?.some(t => t.toLowerCase().includes(queryStr.toLowerCase()))
      );
      setSearchResults(filtered);

      const infoSnapshot = await getDocs(collection(db, 'index_info'));
      const allInfo = infoSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as IndexInfo));
      const filteredInfo = allInfo.filter(info => 
        info.title.toLowerCase().includes(queryStr.toLowerCase()) ||
        info.content.toLowerCase().includes(queryStr.toLowerCase())
      );
      setIndexSearchResults(filteredInfo);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'micronations');
    } finally {
      setLoading(false);
    }
  };

  const navigate = async (targetUrl: string) => {
    const cleanInput = targetUrl.toLowerCase().trim();
    if (!cleanInput) return;

    // If it's not a micronational domain and doesn't look like a URL, treat it as a search
    if (!cleanInput.endsWith('.micro.national') && !cleanInput.startsWith('http') && !cleanInput.includes('.')) {
      performSearch(cleanInput);
      return;
    }

    setLoading(true);
    setError('');
    setView('web');
    
    let cleanUrl = cleanInput.replace('http://', '').replace('https://', '').split('/')[0];
    
    // Enforce .micro.national suffix
    if (!cleanUrl.endsWith('.micro.national')) {
      cleanUrl = cleanUrl + '.micro.national';
    }
    
    setUrl(cleanUrl);

    try {
      const siteDoc = await getDoc(doc(db, 'sites', cleanUrl));
      if (siteDoc.exists()) {
        setCurrentSite(siteDoc.data() as HostedSite);
      } else {
        setCurrentSite(null);
        setError('404 Not Found');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `sites/${cleanUrl}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    navigate('home.micro.national');
  }, []);

  return (
    <div className="h-full flex flex-col bg-slate-50 relative overflow-hidden">
      {/* Browser Header - High Z-Index to stay on top */}
      <div className="bg-slate-200 p-2 flex items-center gap-3 border-b border-slate-300 relative z-[100] shadow-sm">
        <div className="flex items-center gap-1 px-2">
          <button onClick={() => navigate('home.micro.national')} className="p-2 hover:bg-slate-300 rounded-full transition-colors text-slate-600">
            <Home className="w-4 h-4" />
          </button>
          <button className="p-2 hover:bg-slate-300 rounded-full transition-colors text-slate-400"><ChevronLeft className="w-4 h-4" /></button>
          <button className="p-2 hover:bg-slate-300 rounded-full transition-colors text-slate-400"><ChevronRight className="w-4 h-4" /></button>
          <button onClick={() => navigate(url)} className="p-2 hover:bg-slate-300 rounded-full transition-colors text-slate-600"><RotateCcw className="w-4 h-4" /></button>
        </div>
        
        <form 
          className="flex-1 flex items-center bg-white rounded-full border border-slate-300 px-4 py-1.5 focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-transparent transition-all shadow-inner group"
          onSubmit={(e) => { e.preventDefault(); navigate(url); }}
        >
          <Globe className="w-4 h-4 text-slate-400 mr-3 group-focus-within:text-blue-500 transition-colors" />
          <input 
            type="text" 
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="flex-1 bg-transparent border-none outline-none text-slate-700 text-sm font-medium"
            placeholder="Search or enter address"
          />
        </form>

        <div className="flex items-center gap-2 px-2">
          <div className="relative">
            <button 
              onClick={() => setIsAppsOpen(!isAppsOpen)}
              className="p-2 hover:bg-slate-300 rounded-full transition-colors text-slate-600"
            >
              <Grid3X3 className="w-5 h-5" />
            </button>
            <AnimatePresence>
              {isAppsOpen && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 10 }}
                  className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-2xl p-4 grid grid-cols-3 gap-4 z-[100]"
                >
                  <button onClick={() => onNavigate('mail')} className="flex flex-col items-center gap-2 p-2 hover:bg-slate-50 rounded-xl transition-colors">
                    <div className="w-10 h-10 bg-indigo-500 rounded-lg flex items-center justify-center shadow-md">
                      <Mail className="w-6 h-6 text-white" />
                    </div>
                    <span className="text-[10px] font-medium text-slate-600">Mail</span>
                  </button>
                  <button onClick={() => onNavigate('browser')} className="flex flex-col items-center gap-2 p-2 hover:bg-slate-50 rounded-xl transition-colors">
                    <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center shadow-md">
                      <Globe className="w-6 h-6 text-white" />
                    </div>
                    <span className="text-[10px] font-medium text-slate-600">Browser</span>
                  </button>
                  {isAdmin && (
                    <button onClick={() => onNavigate('admin')} className="flex flex-col items-center gap-2 p-2 hover:bg-slate-50 rounded-xl transition-colors">
                      <div className="w-10 h-10 bg-rose-500 rounded-lg flex items-center justify-center shadow-md">
                        <ShieldCheck className="w-6 h-6 text-white" />
                      </div>
                      <span className="text-[10px] font-medium text-slate-600">Admin</span>
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="w-8 h-8 rounded-full bg-slate-300 flex items-center justify-center text-slate-600 text-xs font-bold">
            {profile?.email?.[0].toUpperCase()}
          </div>
        </div>
      </div>

      {/* Browser Content Area - Isolated with relative positioning and lower z-index */}
      <div className="flex-1 bg-white overflow-auto relative z-0 isolate">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-full gap-4">
            <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-slate-400 font-medium animate-pulse">Resolving Domain...</p>
          </div>
        ) : view === 'search' ? (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-auto px-8 py-6">
              <div className="max-w-2xl">
                <p className="text-sm text-slate-500 mb-8">About {searchResults.length + indexSearchResults.length} results (0.42 seconds)</p>
                <div className="space-y-10">
                  {searchResults.length === 0 && indexSearchResults.length === 0 ? (
                    <div className="py-12">
                      <p className="text-slate-800 mb-2">Your search - <span className="font-bold">{searchTerm}</span> - did not match any documents.</p>
                      <p className="text-sm text-slate-600 mt-4">Suggestions:</p>
                      <ul className="list-disc list-inside text-sm text-slate-600 mt-2 ml-4">
                        <li>Make sure that all words are spelled correctly.</li>
                        <li>Try different keywords.</li>
                        <li>Try more general keywords.</li>
                      </ul>
                    </div>
                  ) : (
                    <div className="space-y-10">
                      {indexSearchResults.map((info) => (
                        <div key={info.id} className="group">
                          <div className="flex items-center gap-2 mb-1">
                            <div className="w-7 h-7 bg-amber-100 rounded-full flex items-center justify-center text-[10px] font-bold text-amber-600 overflow-hidden">
                              <Info className="w-4 h-4" />
                            </div>
                            <div className="flex flex-col">
                              <span className="text-xs text-slate-700">Index Information</span>
                              <span className="text-[10px] text-slate-500">home.micro.national</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 mb-1">
                            <h3 className="text-xl text-blue-800 font-medium">{info.title}</h3>
                          </div>
                          <div 
                            className="text-sm text-slate-600 leading-relaxed line-clamp-3 prose prose-sm max-w-none"
                            dangerouslySetInnerHTML={{ __html: info.content }}
                          />
                        </div>
                      ))}
                      {searchResults.map((m) => (
                        <div key={m.id} className="group">
                          <div className="flex items-center gap-2 mb-1">
                            <div className="w-7 h-7 bg-slate-100 rounded-full flex items-center justify-center text-[10px] font-bold text-slate-500 overflow-hidden">
                              {m.flagUrl ? <img src={m.flagUrl} className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : m.name[0]}
                            </div>
                            <div className="flex flex-col">
                              <span className="text-xs text-slate-700">{m.name}</span>
                              <span className="text-[10px] text-slate-500">
                                {m.websiteUrl ? m.websiteUrl : `https://${m.name.toLowerCase().replace(/\s+/g, '')}.micro.national`}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 mb-1">
                            <button 
                              onClick={() => navigate(m.name.toLowerCase().replace(/\s+/g, ''))}
                              className="text-xl text-blue-800 hover:underline block text-left"
                            >
                              {m.name} - Official Micronation Profile
                            </button>
                            {m.websiteUrl && (
                              <a 
                                href={m.websiteUrl} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="p-1 hover:bg-slate-100 rounded text-blue-600 transition-colors"
                                title="Visit External Website"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </a>
                            )}
                          </div>
                          <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                            {m.description}
                          </p>
                          <div className="flex gap-2 mt-2">
                            {m.tags?.map(tag => (
                              <span key={tag} className="text-xs text-blue-600 hover:underline cursor-pointer">#{tag}</span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-full p-8 text-center">
            <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mb-6">
              <ShieldAlert className="w-10 h-10 text-red-500" />
            </div>
            <h2 className="text-3xl font-bold text-slate-800 mb-2">{error}</h2>
            <p className="text-slate-500 max-w-md">
              The domain <span className="font-mono font-bold text-slate-700">{url}</span> is not registered in the MicroNational network.
            </p>
            <button 
              onClick={() => navigate('home.micro.national')}
              className="mt-8 px-6 py-2 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 transition-colors"
            >
              Return Home
            </button>
          </div>
        ) : currentSite && url !== 'home.micro.national' ? (
          <div 
            className="min-h-full w-full prose prose-slate max-w-none"
            dangerouslySetInnerHTML={{ __html: currentSite.html }} 
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-full px-4 -mt-20">
            <div className="flex flex-col items-center mb-12">
              <h1 className="text-7xl font-black tracking-tighter mb-2 flex">
                <span className="text-blue-500">M</span>
                <span className="text-red-500">I</span>
                <span className="text-yellow-500">C</span>
                <span className="text-blue-500">R</span>
                <span className="text-green-500">O</span>
                <span className="text-red-500">N</span>
                <span className="text-blue-500">A</span>
                <span className="text-yellow-500">C</span>
                <span className="text-green-500">I</span>
                <span className="text-red-500">O</span>
                <span className="text-blue-500">N</span>
                <span className="text-yellow-500">A</span>
                <span className="text-green-500">L</span>
              </h1>
              <p className="text-slate-400 font-medium tracking-widest uppercase text-[10px]">by Auralis</p>
            </div>
            
            <form 
              onSubmit={(e) => { e.preventDefault(); navigate(url); }}
              className="w-full max-w-[584px] group"
            >
              <div className="relative flex items-center bg-white border border-slate-200 hover:shadow-md focus-within:shadow-md rounded-full px-5 py-3 transition-all">
                <Search className="w-5 h-5 text-slate-400 mr-3" />
                <input 
                  type="text" 
                  value={url === 'home.micro.national' ? '' : url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="flex-1 bg-transparent border-none outline-none text-slate-800"
                  placeholder="Search the MicroNational network..."
                />
              </div>
      <div className="flex justify-center gap-3 mt-8">
        <button type="submit" className="px-5 py-2 bg-slate-50 border border-transparent hover:border-slate-200 hover:shadow-sm rounded text-sm text-slate-700 transition-all">MICRONACIONAL Search</button>
      </div>
            </form>

            {/* Index Info Section */}
            {indexInfo.length > 0 && (
              <div className="mt-16 w-full max-w-3xl grid grid-cols-1 md:grid-cols-2 gap-6 pb-12">
                {indexInfo.map((info) => (
                  <div key={info.id} className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all group">
                    <h3 className="text-lg font-bold text-slate-800 mb-2 group-hover:text-blue-600 transition-colors">{info.title}</h3>
                    <div 
                      className="text-sm text-slate-600 leading-relaxed prose prose-sm max-w-none"
                      dangerouslySetInnerHTML={{ __html: info.content }}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// --- Mail App ---

function MailApp({ onNavigate }: { onNavigate: (app: string) => void }) {
  const { profile, isAdmin } = useMicroNational();
  const [emails, setEmails] = useState<InternalEmail[]>([]);
  const [view, setView] = useState<'inbox' | 'compose' | 'read'>('inbox');
  const [selectedEmail, setSelectedEmail] = useState<InternalEmail | null>(null);
  const [isAppsOpen, setIsAppsOpen] = useState(false);
  
  // Compose state
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!profile) return;
    const q = query(
      collection(db, 'emails'),
      where('to', '==', profile.email)
    );
    return onSnapshot(q, (snapshot) => {
      const fetchedEmails = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as InternalEmail));
      // Sort in memory to avoid index requirement
      setEmails(fetchedEmails.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'emails');
    });
  }, [profile]);

  const sendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSending(true);
    try {
      await addDoc(collection(db, 'emails'), {
        from: profile.email,
        to,
        subject,
        body,
        timestamp: new Date().toISOString(),
        read: false
      });
      setView('inbox');
      setTo('');
      setSubject('');
      setBody('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'emails');
    } finally {
      setSending(false);
    }
  };

  const deleteEmail = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'emails', id));
      setView('inbox');
      setSelectedEmail(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `emails/${id}`);
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-900">
      {/* Mail Header with App Launcher */}
      <div className="bg-slate-800 p-3 flex items-center justify-between border-b border-slate-700">
        <div className="flex items-center gap-3">
          <Mail className="w-5 h-5 text-indigo-400" />
          <h1 className="text-white font-bold">MICRONACIONAL Mail</h1>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="relative">
            <button 
              onClick={() => setIsAppsOpen(!isAppsOpen)}
              className="p-2 hover:bg-slate-700 rounded-full transition-colors text-slate-400"
            >
              <Grid3X3 className="w-5 h-5" />
            </button>
            <AnimatePresence>
              {isAppsOpen && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 10 }}
                  className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-2xl p-4 grid grid-cols-3 gap-4 z-[100]"
                >
                  <button onClick={() => onNavigate('mail')} className="flex flex-col items-center gap-2 p-2 hover:bg-slate-50 rounded-xl transition-colors">
                    <div className="w-10 h-10 bg-indigo-500 rounded-lg flex items-center justify-center shadow-md">
                      <Mail className="w-6 h-6 text-white" />
                    </div>
                    <span className="text-[10px] font-medium text-slate-600">Mail</span>
                  </button>
                  <button onClick={() => onNavigate('browser')} className="flex flex-col items-center gap-2 p-2 hover:bg-slate-50 rounded-xl transition-colors">
                    <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center shadow-md">
                      <Globe className="w-6 h-6 text-white" />
                    </div>
                    <span className="text-[10px] font-medium text-slate-600">Browser</span>
                  </button>
                  {isAdmin && (
                    <button onClick={() => onNavigate('admin')} className="flex flex-col items-center gap-2 p-2 hover:bg-slate-50 rounded-xl transition-colors">
                      <div className="w-10 h-10 bg-rose-500 rounded-lg flex items-center justify-center shadow-md">
                        <ShieldCheck className="w-6 h-6 text-white" />
                      </div>
                      <span className="text-[10px] font-medium text-slate-600">Admin</span>
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-white text-xs font-bold">
            {profile?.email?.[0].toUpperCase()}
          </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <div className="w-64 bg-slate-800/50 border-r border-slate-700 p-4 flex flex-col gap-2">
          <button 
            onClick={() => setView('compose')}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-colors mb-4"
          >
            <Plus className="w-5 h-5" /> Compose
          </button>
          <button 
            onClick={() => setView('inbox')}
            className={`w-full p-3 rounded-xl flex items-center gap-3 transition-colors ${view === 'inbox' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:bg-slate-700/50'}`}
          >
            <Inbox className="w-5 h-5" /> Inbox
          </button>
          <button className="w-full p-3 rounded-xl flex items-center gap-3 text-slate-400 hover:bg-slate-700/50 transition-colors">
            <Send className="w-5 h-5" /> Sent
          </button>
          <button className="w-full p-3 rounded-xl flex items-center gap-3 text-slate-400 hover:bg-slate-700/50 transition-colors">
            <Trash2 className="w-5 h-5" /> Trash
          </button>
        </div>

        <div className="flex-1 flex flex-col">
          {view === 'inbox' && (
            <div className="flex-1 overflow-auto">
              {emails.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-500">
                  <Mail className="w-16 h-16 mb-4 opacity-20" />
                  <p>Your inbox is empty</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-800">
                  {emails.map((email) => (
                    <button
                      key={email.id}
                      onClick={() => { setSelectedEmail(email); setView('read'); }}
                      className={`w-full p-4 flex items-center gap-4 hover:bg-slate-800/50 transition-colors text-left ${!email.read ? 'bg-blue-500/5' : ''}`}
                    >
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold ${!email.read ? 'bg-blue-600' : 'bg-slate-700'}`}>
                        {email.from[0].toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <span className={`text-sm ${!email.read ? 'text-white font-bold' : 'text-slate-300'}`}>{email.from}</span>
                          <span className="text-xs text-slate-500">{new Date(email.timestamp).toLocaleDateString()}</span>
                        </div>
                        <h4 className={`text-sm truncate ${!email.read ? 'text-white font-medium' : 'text-slate-400'}`}>{email.subject}</h4>
                        <p className="text-xs text-slate-500 truncate">{email.body}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {view === 'compose' && (
            <form onSubmit={sendEmail} className="flex-1 p-8 flex flex-col gap-4">
              <h2 className="text-2xl font-bold text-white mb-4">New Message</h2>
              <input 
                type="email" 
                placeholder="To: user@micro.national"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-lg p-3 text-white outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
              <input 
                type="text" 
                placeholder="Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-lg p-3 text-white outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
              <textarea 
                placeholder="Write your message here..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="flex-1 bg-slate-950 border border-slate-700 rounded-lg p-4 text-white outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                required
              />
              <div className="flex justify-end gap-4">
                <button type="button" onClick={() => setView('inbox')} className="px-6 py-2 text-slate-400 hover:text-white transition-colors">Cancel</button>
                <button type="submit" disabled={sending} className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-8 py-2 rounded-lg transition-colors flex items-center gap-2">
                  <Send className="w-4 h-4" /> {sending ? 'Sending...' : 'Send'}
                </button>
              </div>
            </form>
          )}

          {view === 'read' && selectedEmail && (
            <div className="flex-1 p-8 flex flex-col">
              <div className="flex items-center justify-between mb-8">
                <button onClick={() => setView('inbox')} className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors">
                  <ChevronLeft className="w-5 h-5" /> Back to Inbox
                </button>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => deleteEmail(selectedEmail.id)}
                    className="p-2 hover:bg-red-500/20 rounded-lg text-slate-400 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <h2 className="text-3xl font-bold text-white mb-2">{selectedEmail.subject}</h2>
              <div className="flex items-center gap-3 mb-8 p-4 bg-slate-800/30 rounded-xl">
                <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white text-xl font-bold">
                  {selectedEmail.from[0].toUpperCase()}
                </div>
                <div>
                  <div className="text-white font-medium">{selectedEmail.from}</div>
                  <div className="text-slate-500 text-sm">To: {selectedEmail.to} • {new Date(selectedEmail.timestamp).toLocaleString()}</div>
                </div>
              </div>
              <div className="flex-1 text-slate-300 whitespace-pre-wrap leading-relaxed">
                {selectedEmail.body}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AdminApp({ onNavigate }: { onNavigate: (app: string) => void }) {
  const { profile, isAdmin } = useMicroNational();
  const [tab, setTab] = useState<'sites' | 'micronations' | 'index'>('sites');
  const [allSites, setAllSites] = useState<HostedSite[]>([]);
  const [allInfo, setAllInfo] = useState<IndexInfo[]>([]);
  const [isAppsOpen, setIsAppsOpen] = useState(false);
  
  // Site state
  const [domain, setDomain] = useState('');
  const [html, setHtml] = useState('');
  const [siteTitle, setSiteTitle] = useState('');
  
  // Micronation state
  const [mName, setMName] = useState('');
  const [mDesc, setMDesc] = useState('');
  const [mFlag, setMFlag] = useState('');
  const [mWebsite, setMWebsite] = useState('');
  const [mTags, setMTags] = useState('');

  // Index Info state
  const [infoTitle, setInfoTitle] = useState('');
  const [infoContent, setInfoContent] = useState('');
  const [infoOrder, setInfoOrder] = useState('0');

  useEffect(() => {
    const q = query(collection(db, 'sites'), orderBy('createdAt', 'desc'));
    const unsubscribeSites = onSnapshot(q, (snapshot) => {
      setAllSites(snapshot.docs.map(doc => doc.data() as HostedSite));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'sites');
    });

    const qInfo = query(collection(db, 'index_info'), orderBy('order', 'asc'));
    const unsubscribeInfo = onSnapshot(qInfo, (snapshot) => {
      setAllInfo(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as IndexInfo)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'index_info');
    });

    return () => {
      unsubscribeSites();
      unsubscribeInfo();
    };
  }, []);

  const createSite = async (e: React.FormEvent) => {
    e.preventDefault();
    let finalDomain = domain.toLowerCase().trim();
    if (!finalDomain.endsWith('.micro.national')) {
      finalDomain = finalDomain + '.micro.national';
    }

    try {
      await setDoc(doc(db, 'sites', finalDomain), {
        domain: finalDomain,
        html,
        title: siteTitle,
        ownerUid: auth.currentUser?.uid,
        createdAt: new Date().toISOString()
      });
      alert(`Site published at ${finalDomain}!`);
      setDomain(''); setHtml(''); setSiteTitle('');
    } catch (err) { 
      handleFirestoreError(err, OperationType.WRITE, `sites/${finalDomain}`);
    }
  };

  const deleteSite = async (domainToDelete: string) => {
    try {
      await deleteDoc(doc(db, 'sites', domainToDelete));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `sites/${domainToDelete}`);
    }
  };

  const createMicronation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'micronations'), {
        name: mName,
        description: mDesc,
        flagUrl: mFlag,
        websiteUrl: mWebsite,
        tags: mTags.split(',').map(t => t.trim()),
      });
      alert('Micronation added to database!');
      setMName(''); setMDesc(''); setMFlag(''); setMWebsite(''); setMTags('');
    } catch (err) { 
      handleFirestoreError(err, OperationType.CREATE, 'micronations');
    }
  };

  const createIndexInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'index_info'), {
        title: infoTitle,
        content: infoContent,
        order: parseInt(infoOrder) || 0,
      });
      alert('Info added to index!');
      setInfoTitle(''); setInfoContent(''); setInfoOrder('0');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'index_info');
    }
  };

  const deleteIndexInfo = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'index_info', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `index_info/${id}`);
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-900">
      {/* Admin Header with App Launcher */}
      <div className="bg-slate-800 p-3 flex items-center justify-between border-b border-slate-700">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-rose-400" />
          <h1 className="text-white font-bold">MICRONACIONAL Admin</h1>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="relative">
            <button 
              onClick={() => setIsAppsOpen(!isAppsOpen)}
              className="p-2 hover:bg-slate-700 rounded-full transition-colors text-slate-400"
            >
              <Grid3X3 className="w-5 h-5" />
            </button>
            <AnimatePresence>
              {isAppsOpen && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 10 }}
                  className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-2xl p-4 grid grid-cols-3 gap-4 z-[100]"
                >
                  <button onClick={() => onNavigate('mail')} className="flex flex-col items-center gap-2 p-2 hover:bg-slate-50 rounded-xl transition-colors">
                    <div className="w-10 h-10 bg-indigo-500 rounded-lg flex items-center justify-center shadow-md">
                      <Mail className="w-6 h-6 text-white" />
                    </div>
                    <span className="text-[10px] font-medium text-slate-600">Mail</span>
                  </button>
                  <button onClick={() => onNavigate('browser')} className="flex flex-col items-center gap-2 p-2 hover:bg-slate-50 rounded-xl transition-colors">
                    <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center shadow-md">
                      <Globe className="w-6 h-6 text-white" />
                    </div>
                    <span className="text-[10px] font-medium text-slate-600">Browser</span>
                  </button>
                  {isAdmin && (
                    <button onClick={() => onNavigate('admin')} className="flex flex-col items-center gap-2 p-2 hover:bg-slate-50 rounded-xl transition-colors">
                      <div className="w-10 h-10 bg-rose-500 rounded-lg flex items-center justify-center shadow-md">
                        <ShieldCheck className="w-6 h-6 text-white" />
                      </div>
                      <span className="text-[10px] font-medium text-slate-600">Admin</span>
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-white text-xs font-bold">
            {profile?.email?.[0].toUpperCase()}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-8">
        <div className="flex items-center gap-4 mb-8">
          <button 
            onClick={() => setTab('sites')}
            className={`px-6 py-2 rounded-xl font-bold transition-all ${tab === 'sites' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:text-white'}`}
          >
            Domain Manager
          </button>
          <button 
            onClick={() => setTab('micronations')}
            className={`px-6 py-2 rounded-xl font-bold transition-all ${tab === 'micronations' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'text-slate-400 hover:text-white'}`}
          >
            Micronation Database
          </button>
          <button 
            onClick={() => setTab('index')}
            className={`px-6 py-2 rounded-xl font-bold transition-all ${tab === 'index' ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/20' : 'text-slate-400 hover:text-white'}`}
          >
            Index Info
          </button>
        </div>

        <div className="flex-1 max-w-6xl grid grid-cols-1 lg:grid-cols-2 gap-8">
          {tab === 'sites' ? (
            <>
              <form onSubmit={createSite} className="space-y-4 bg-slate-800/50 p-8 rounded-2xl border border-slate-700 h-fit">
                <h2 className="text-2xl font-bold text-white mb-4">Register Domain & Host Site</h2>
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1">Domain Name</label>
                    <div className="relative">
                      <input 
                        type="text" 
                        placeholder="example"
                        value={domain}
                        onChange={(e) => setDomain(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 pr-32 text-white outline-none focus:ring-2 focus:ring-blue-500"
                        required
                      />
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-mono pointer-events-none">
                        .micro.national
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1">Site Title</label>
                    <input 
                      type="text" 
                      placeholder="My Micronation"
                      value={siteTitle}
                      onChange={(e) => setSiteTitle(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-white outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">HTML Content</label>
                  <textarea 
                    placeholder="<h1>Welcome</h1><p>This is my land.</p>"
                    value={html}
                    onChange={(e) => setHtml(e.target.value)}
                    className="w-full h-64 bg-slate-950 border border-slate-700 rounded-lg p-4 text-white font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                    required
                  />
                </div>
                <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl transition-colors">
                  Publish to Network
                </button>
              </form>

              <div className="bg-slate-800/50 p-8 rounded-2xl border border-slate-700 overflow-hidden flex flex-col">
                <h2 className="text-2xl font-bold text-white mb-6">Hosted Domains</h2>
                <div className="flex-1 overflow-auto space-y-3">
                  {allSites.map((site) => (
                    <div key={site.domain} className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between group">
                      <div>
                        <div className="text-white font-bold text-sm">{site.domain}</div>
                        <div className="text-slate-500 text-xs">{site.title}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => { setDomain(site.domain.replace('.micro.national', '')); setHtml(site.html); setSiteTitle(site.title); }}
                          className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
                        >
                          <Layout className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => deleteSite(site.domain)}
                          className="p-2 hover:bg-red-500/20 rounded-lg text-slate-400 hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : tab === 'micronations' ? (
            <form onSubmit={createMicronation} className="space-y-4 bg-slate-800/50 p-8 rounded-2xl border border-slate-700">
              <h2 className="text-2xl font-bold text-white mb-4">Add Micronation Entry</h2>
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Micronation Name</label>
                <input 
                  type="text" 
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-white outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Description</label>
                <textarea 
                  value={mDesc}
                  onChange={(e) => setMDesc(e.target.value)}
                  className="w-full h-32 bg-slate-950 border border-slate-700 rounded-lg p-4 text-white outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Flag URL</label>
                <input 
                  type="url" 
                  value={mFlag}
                  onChange={(e) => setMFlag(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-white outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Website URL (External)</label>
                <input 
                  type="url" 
                  value={mWebsite}
                  onChange={(e) => setMWebsite(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-white outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="https://example.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Tags (comma separated)</label>
                <input 
                  type="text" 
                  value={mTags}
                  onChange={(e) => setMTags(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-white outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="republic, europe, peaceful"
                />
              </div>
              <button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl transition-colors">
                Add to Search Index
              </button>
            </form>
          ) : (
            <>
              <form onSubmit={createIndexInfo} className="space-y-4 bg-slate-800/50 p-8 rounded-2xl border border-slate-700 h-fit">
                <h2 className="text-2xl font-bold text-white mb-4">Add Index Information</h2>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Title</label>
                  <input 
                    type="text" 
                    value={infoTitle}
                    onChange={(e) => setInfoTitle(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-white outline-none focus:ring-2 focus:ring-amber-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Content (Text/HTML)</label>
                  <textarea 
                    value={infoContent}
                    onChange={(e) => setInfoContent(e.target.value)}
                    className="w-full h-48 bg-slate-950 border border-slate-700 rounded-lg p-4 text-white outline-none focus:ring-2 focus:ring-amber-500 resize-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-1">Display Order</label>
                  <input 
                    type="number" 
                    value={infoOrder}
                    onChange={(e) => setInfoOrder(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-white outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <button type="submit" className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-3 rounded-xl transition-colors">
                  Add to Index
                </button>
              </form>

              <div className="bg-slate-800/50 p-8 rounded-2xl border border-slate-700 overflow-hidden flex flex-col">
                <h2 className="text-2xl font-bold text-white mb-6">Current Index Info</h2>
                <div className="flex-1 overflow-auto space-y-3">
                  {allInfo.map((info) => (
                    <div key={info.id} className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between group">
                      <div className="flex-1 min-w-0">
                        <div className="text-white font-bold text-sm truncate">{info.title}</div>
                        <div className="text-slate-500 text-xs truncate">{info.content}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-slate-600 px-2 py-1 bg-slate-900 rounded">Order: {info.order}</span>
                        <button 
                          onClick={() => deleteIndexInfo(info.id)}
                          className="p-2 hover:bg-red-500/20 rounded-lg text-slate-400 hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// --- Root App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    console.log("[DEBUG] useEffect started");
    const safetyTimeout = setTimeout(() => {
      console.log("[DEBUG] Safety timeout reached, forcing loading to false");
      setLoading(false);
    }, 5000); // 5 seconds safety timeout

    async function testConnection() {
      console.log("[DEBUG] testConnection started");
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
        console.log("[DEBUG] testConnection success");
      } catch (error) {
        console.error("[DEBUG] testConnection error:", error);
        if(error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration. ");
        }
      }
    }
    testConnection();

    console.log("[DEBUG] Setting up onAuthStateChanged");
    return onAuthStateChanged(auth, async (u) => {
      clearTimeout(safetyTimeout);
      console.log(`[DEBUG] onAuthStateChanged fired: ${u ? u.uid : 'null'}`);
      setUser(u);
      console.log(`[DEBUG] Database: ${db.type === 'firestore' ? (db as any)._databaseId.database : 'unknown'}`);
      if (u) {
        const docRef = doc(db, 'users', u.uid);
        console.log(`[DEBUG] Fetching profile: ${docRef.path}`);
        try {
          const docSnap = await getDocFromServer(docRef);
          console.log(`[DEBUG] Profile fetch result: ${docSnap.exists() ? 'exists' : 'not found'}`);
          if (docSnap.exists()) {
            setProfile(docSnap.data() as UserProfile);
          } else {
            console.log("[DEBUG] Creating new profile");
            const newProfile: UserProfile = {
              uid: u.uid,
              email: u.email || '',
              displayName: u.displayName || 'MICRONACIONAL Citizen',
              role: (u.email === 'mainosalvi@gmail.com' || u.email === 'auralisrepublic@micro.national') ? 'admin' : 'user',
              createdAt: new Date().toISOString()
            };
            await setDoc(docRef, newProfile);
            setProfile(newProfile);
            console.log("[DEBUG] New profile created");
          }
        } catch (err) {
          console.error("[DEBUG] Error in profile fetch/create:", err);
        }
      } else {
        setProfile(null);
      }
      console.log("[DEBUG] Setting loading to false");
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="h-screen w-screen bg-slate-950 flex items-center justify-center">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
        >
          <RotateCcw className="w-12 h-12 text-blue-500" />
        </motion.div>
      </div>
    );
  }

  const isAdmin = profile?.role === 'admin' || user?.email === 'mainosalvi@gmail.com' || user?.email === 'auralisrepublic@micro.national';

  return (
    <ErrorBoundary>
      <MicroNationalContext.Provider value={{ user, profile, loading, isAdmin }}>
        {!user ? <Auth /> : <OS />}
      </MicroNationalContext.Provider>
    </ErrorBoundary>
  );
}
