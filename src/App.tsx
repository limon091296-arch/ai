/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  CloudRain as CloudArrowUp, 
  Image as ImageIcon, 
  ArrowUpCircle, 
  ArrowDownCircle, 
  Settings, 
  User, 
  LogOut, 
  Loader2, 
  CheckCircle2, 
  X,
  ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  auth, 
  db, 
  googleProvider, 
  signInWithPopup, 
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  OperationType,
  handleFirestoreError
} from './lib/firebase';
import { 
  doc, 
  getDoc, 
  setDoc, 
  onSnapshot, 
  collection, 
  query, 
  orderBy, 
  addDoc, 
  updateDoc, 
  serverTimestamp,
  getDocs
} from 'firebase/firestore';

// Types
interface UserProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  email: string;
  role: 'user' | 'admin';
  isPro: boolean;
  paymentStatus: 'none' | 'pending' | 'approved';
  createdAt: any;
}

interface AnalysisResult {
  signal: 'UP' | 'DOWN';
  confidence: number;
  reasoning: string;
  analysisId: string;
}

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [errorMsg, setErrorMsg] = useState('');
  const [retryTimer, setRetryTimer] = useState<number | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminSettings, setAdminSettings] = useState({ bkashNumber: '019258144XX' });
  const [pendingPayments, setPendingPayments] = useState<any[]>([]);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setLoading(true);
      if (firebaseUser) {
        setUser(firebaseUser);
        const userRef = doc(db, 'users', firebaseUser.uid);
        let userSnap;
        try {
          userSnap = await getDoc(userRef);
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
          setLoading(false);
          return;
        }
        
        if (!userSnap.exists()) {
          const newProfile: any = {
            uid: firebaseUser.uid,
            displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Trader',
            photoURL: firebaseUser.photoURL || `https://i.pravatar.cc/150?u=${firebaseUser.uid}`,
            email: firebaseUser.email || '',
            role: firebaseUser.email === 'limon258144@gmail.com' ? 'admin' : 'user',
            isPro: firebaseUser.email === 'limon258144@gmail.com',
            paymentStatus: firebaseUser.email === 'limon258144@gmail.com' ? 'approved' : 'none',
            createdAt: serverTimestamp(),
          };
          try {
            await setDoc(userRef, newProfile);
          } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, `users/${firebaseUser.uid}`);
          }
          setProfile(newProfile as UserProfile);
        }
      } else {
        setUser(null);
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (user) {
      const userRef = doc(db, 'users', user.uid);
      const unsub = onSnapshot(userRef, (doc) => {
        if (doc.exists()) {
          setProfile(doc.data() as UserProfile);
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
      });
      return () => unsub();
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      const settingsRef = doc(db, 'settings', 'config');
      const unsub = onSnapshot(settingsRef, (doc) => {
        if (doc.exists()) {
          setAdminSettings(doc.data() as any);
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, 'settings/config');
      });
      return () => unsub();
    }
  }, [user]);

  useEffect(() => {
    if (profile?.role === 'admin') {
      const q = query(collection(db, 'payments'), orderBy('createdAt', 'desc'));
      const unsub = onSnapshot(q, (snapshot) => {
        const payments = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setPendingPayments(payments);
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'payments');
      });
      return () => unsub();
    }
    if (profile?.email?.toLowerCase() === 'limon258144@gmail.com' && profile.role !== 'admin') {
      updateDoc(doc(db, 'users', profile.uid), { 
        role: 'admin', 
        isPro: true, 
        paymentStatus: 'approved' 
      });
    }
  }, [profile]);

  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Login failed:', error);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    try {
      if (authMode === 'signup') {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        if (email.toLowerCase() === 'limon258144@gmail.com') {
           await updateDoc(doc(db, 'users', userCredential.user.uid), { 
             role: 'admin', 
             isPro: true,
             paymentStatus: 'approved'
           });
        }
      } else {
        try {
          await signInWithEmailAndPassword(auth, email, password);
        } catch (err: any) {
          if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
            setErrorMsg('এই ইমেইল দিয়ে কোনো একাউন্ট নেই অথবা পাসওয়ার্ড ভুল। আগে Signup করেছেন কি? না করলে নিচে "Signup Now" ক্লিক করুন।');
            return;
          }
          throw err;
        }
      }
    } catch (error: any) {
      console.error(error);
      if (error.code === 'auth/operation-not-allowed') {
        setErrorMsg('Firebase Console থেকে Email/Password অপশনটি Enable করতে হবে।');
      } else if (error.code === 'auth/email-already-in-use') {
        setErrorMsg('এই ইমেইল দিয়ে আগেই একাউন্ট করা আছে। সরাসরি Login করুন।');
      } else if (error.code === 'auth/weak-password') {
        setErrorMsg('পাসওয়ার্ড অন্তত ৬ সংখ্যার হতে হবে।');
      } else {
        setErrorMsg(error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => auth.signOut();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImage(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Keep track of paste events globally
  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf("image") !== -1) {
          const blob = items[i].getAsFile();
          if (blob) {
            const reader = new FileReader();
            reader.onload = (event) => {
              setImage(event.target?.result as string);
            };
            reader.readAsDataURL(blob);
          }
        }
      }
    };
    window.addEventListener('paste', handleGlobalPaste);
    return () => window.removeEventListener('paste', handleGlobalPaste);
  }, []);

  useEffect(() => {
    let interval: any;
    if (retryTimer !== null && retryTimer > 0) {
      interval = setInterval(() => {
        setRetryTimer(prev => (prev !== null && prev > 0 ? prev - 1 : null));
      }, 1000);
    } else {
      setRetryTimer(null);
    }
    return () => clearInterval(interval);
  }, [retryTimer]);

  const runAnalysis = async () => {
    if (!image && !chatInput) return alert("দয়া করে একটি চার্ট অথবা টেক্সট দিন!");
    setAnalyzing(true);
    setResult(null);

    const userRef = doc(db, 'users', profile!.uid);
    
    try {
      const resp = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image, text: chatInput }),
      });

      if (!resp.ok) {
        const errorData = await resp.json();
        if (resp.status === 429 && errorData.retryAfter) {
          setRetryTimer(errorData.retryAfter);
        }
        throw new Error(errorData.error || "Analysis failed");
      }
      
      const data = await resp.json();
      
      const analysisId = "TR-" + Math.random().toString(36).substr(2, 6).toUpperCase();
      const finalResult = { ...data, analysisId };
      setResult(finalResult);
      setErrorMsg(''); // Clear any previous analysis errors

      if (profile?.isPro) {
        try {
          await addDoc(collection(db, "users", profile.uid, "analyses"), {
            ...finalResult,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${profile.uid}/analyses`);
        }
      }
    } catch (error: any) {
      console.error(error);
      setErrorMsg(error.message || "Failed to analyze data.");
      setResult(null);
    } finally {
      setAnalyzing(false);
    }
  };

  const submitPayment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const senderNumber = formData.get('senderNumber') as string;
    const trxId = formData.get('trxId') as string;
    const amount = formData.get('amount') as string;

    if (!senderNumber || !trxId || !amount) return alert("All fields are required");

    try {
      await addDoc(collection(db, 'payments'), {
        userId: profile?.uid,
        userEmail: profile?.email,
        senderNumber,
        trxId,
        amount: Number(amount),
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      
      if (profile?.uid) {
        await updateDoc(doc(db, 'users', profile.uid), { 
          paymentStatus: 'pending' 
        });
      }
      
      alert("পেমেন্ট রিকোয়েস্ট সাবমিট হয়েছে! অ্যাডমিন যাচাই করার পর আপনার প্রো এক্সেস চালু হবে।");
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'payments');
    }
  };

  const approvePayment = async (paymentId: string, userId: string) => {
    try {
      await updateDoc(doc(db, 'payments', paymentId), { status: 'approved' });
      await updateDoc(doc(db, 'users', userId), { 
        isPro: true,
        paymentStatus: 'approved'
      });
    } catch (error) {
       handleFirestoreError(error, OperationType.UPDATE, `payments/${paymentId}`);
    }
  };

  const rejectPayment = async (paymentId: string, userId: string) => {
    try {
      await updateDoc(doc(db, 'payments', paymentId), { status: 'rejected' });
      await updateDoc(doc(db, 'users', userId), { 
        paymentStatus: 'none'
      });
      alert("পেমেন্ট রিজেক্ট করা হয়েছে।");
    } catch (error) {
       handleFirestoreError(error, OperationType.UPDATE, `payments/${paymentId}`);
    }
  };

  const updateBkashNum = async (num: string) => {
    try {
      await setDoc(doc(db, 'settings', 'config'), { bkashNumber: num, updatedAt: serverTimestamp() });
      alert("বিকাশ নাম্বার আপডেট হয়েছে!");
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/config');
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0b0e14]">
        <Loader2 className="h-8 w-8 animate-spin text-[#00e676]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0b0e14] px-4 py-12 text-center">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm"
        >
          <div className="mb-8 text-4xl font-bold tracking-tighter">
            TRADER<span className="text-[#00e676]">SENSEAI</span>
          </div>
          
          <div className="glass-card mb-8 rounded-2xl p-6 text-left border border-[#242b38]">
            <h2 className="mb-2 text-xl font-bold">{authMode === 'login' ? 'Login' : 'Create Account'}</h2>
            <p className="mb-6 text-sm text-[#8a919e]">
              {authMode === 'login' ? 'Welcome back! Please login.' : 'Join the future of trading today.'}
            </p>

            <form onSubmit={handleAuth} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#8a919e] uppercase">Email Address</label>
                <input 
                  type="email" 
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-[#384356] bg-[#0b0e14] px-4 py-3 text-sm focus:border-[#00e676] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#8a919e] uppercase">Password</label>
                <input 
                  type="password" 
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#384356] bg-[#0b0e14] px-4 py-3 text-sm focus:border-[#00e676] focus:outline-none"
                />
              </div>

              {errorMsg && <p className="text-xs text-red-500">{errorMsg}</p>}

              <button 
                type="submit"
                disabled={loading}
                className="btn-action w-full rounded-xl bg-[#00e676] py-3 text-sm font-bold text-black shadow-[0_0_20px_rgba(0,230,118,0.2)]"
              >
                {loading ? <Loader2 className="mx-auto animate-spin" size={20} /> : (authMode === 'login' ? 'Login' : 'Signup')}
              </button>
            </form>

            <div className="my-6 flex items-center gap-4 text-[#242b38]">
              <div className="h-[1px] flex-1 bg-[#242b38]"></div>
              <span className="text-[10px] font-bold uppercase">OR</span>
              <div className="h-[1px] flex-1 bg-[#242b38]"></div>
            </div>

            <button 
              onClick={handleGoogleLogin}
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#384356] bg-white/5 py-3 text-sm font-bold transition-all hover:bg-white/10"
            >
              <img src="https://www.google.com/favicon.ico" alt="Google" className="h-4 w-4" />
              Continue with Google
            </button>

            <p className="mt-6 text-center text-xs text-[#8a919e]">
              {authMode === 'login' ? "Don't have an account? " : "Already have an account? "}
              <button 
                onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')}
                className="font-bold text-[#00e676] hover:underline"
              >
                {authMode === 'login' ? 'Signup Now' : 'Login Now'}
              </button>
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-[#0b0e14] text-white">
      <nav className="flex h-16 shrink-0 items-center justify-between border-b border-[#242b38] bg-[#161a23] px-8">
        <div className="flex items-center gap-8">
          <div className="text-xl font-bold tracking-widest">
            TRADER<span className="text-[#00e676]">SENSEAI</span>
          </div>
          <div className="hidden h-4 w-[1px] bg-[#242b38] md:block"></div>
          <div className="hidden items-center gap-3 text-[10px] font-semibold tracking-wider text-[#8a919e] uppercase md:flex">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#00e676]"></span>
              Ultra-Low Latency Active
            </span>
            <span className="ml-4 opacity-50">Server: SG-HK-AI-01</span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {profile?.role === 'admin' && (
            <button 
              onClick={() => setShowAdminModal(true)}
              className="flex items-center gap-2 rounded-lg border border-[#00e676]/30 bg-[#00e676]/10 px-4 py-2 text-xs font-bold text-[#00e676] transition-all hover:bg-[#00e676]/20"
            >
              <ShieldCheck size={16} />
              অ্যাডমিন কনসোল
            </button>
          )}
          
          <div 
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#242b38] bg-[#1e2330] px-4 py-2 transition-colors hover:bg-[#2d3545]"
            onClick={() => setShowProfileModal(true)}
          >
            <div className="relative">
              <img src={profile?.photoURL} alt="Avatar" className="h-8 w-8 rounded-full border border-[#00e676] object-cover" />
              <div className="absolute -bottom-1 -right-1 h-3 w-3 rounded-full border-2 border-[#161a23] bg-[#00e676]"></div>
            </div>
            <div className="hidden flex-col md:flex">
              <span className="text-xs font-bold">{profile?.displayName}</span>
              <span className="text-[10px] text-[#8a919e] uppercase tracking-tighter">View Profile</span>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex flex-1 flex-col items-center overflow-y-auto p-4 scrollbar-hide">
        {profile?.paymentStatus === 'pending' ? (
          <div className="flex w-full max-w-[360px] flex-1 items-center justify-center">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-card flex w-full flex-col items-center gap-6 rounded-2xl p-8 text-center"
            >
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-yellow-500/10 text-yellow-500">
                <Loader2 size={48} className="animate-spin" />
              </div>
              <div>
                <h2 className="mb-2 text-xl font-bold">Wait for Admin Approval</h2>
                <p className="text-sm text-[#8a919e]">
                  আপনার পেমেন্ট রিকোয়েস্ট অ্যাডমিন প্যানেলে জমা আছে। অ্যাডমিন আপনার TrxID ভেরিফাই করার পর আপনার একাউন্ট একটিভেট করে দেবে। দয়া করে অপেক্ষা করুন।
                </p>
              </div>
              <div className="flex w-full flex-col gap-2 rounded-xl bg-white/5 p-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#8a919e]">Account Type</span>
                  <span className="font-bold text-[#00e676]">PRO UPGRADE</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8a919e]">Request Status</span>
                  <span className="font-bold text-yellow-500 uppercase">Awaiting Verify</span>
                </div>
              </div>
              <button 
                onClick={handleLogout}
                className="text-xs font-bold text-red-500 hover:underline"
              >
                Log out
              </button>
            </motion.div>
          </div>
        ) : !profile?.isPro ? (
          <div className="flex w-full max-w-[360px] flex-1 items-center justify-center">
            <PaymentWall adminNumber={adminSettings.bkashNumber} onSubmit={submitPayment} />
          </div>
        ) : (
          <div className="flex w-full max-w-[360px] flex-col gap-4 pb-12">
            {/* Verdict Card - Main Result Area */}
            <div className="glass-card relative flex flex-col items-center justify-center overflow-hidden rounded-2xl p-6 text-center shadow-xl">
              <div className="absolute top-4 left-4 text-left">
                <p className="text-[8px] tracking-widest text-[#8a919e] uppercase">Status</p>
                <p className="f-mono text-[10px] tracking-tighter text-[#00e676]">{result?.analysisId || "READY"}</p>
              </div>
              
              <div className="my-4 space-y-3">
                <h2 className="text-[9px] tracking-[0.4em] text-[#8a919e] uppercase font-bold">Market Analysis Verdict</h2>
                {analyzing ? (
                  <div className="flex flex-col items-center gap-2 py-4">
                    <Loader2 className="h-10 w-10 animate-spin text-[#00e676] opacity-60" />
                    <p className="f-mono text-[10px] tracking-widest text-[#00e676] animate-pulse">GENERATING...</p>
                  </div>
                ) : errorMsg ? (
                  <div className="flex flex-col items-center gap-2 py-4">
                     {retryTimer !== null ? (
                        <div className="flex flex-col items-center gap-3">
                          <div className="relative flex h-16 w-16 items-center justify-center">
                            <Loader2 className="absolute h-full w-full animate-spin text-[#00e676] opacity-20" />
                            <div className="f-mono text-xl font-black text-[#00e676]">
                              {retryTimer}s
                            </div>
                          </div>
                          <div className="space-y-1">
                            <p className="f-mono text-xs font-black tracking-[0.2em] text-[#00e676] uppercase">AI Recharging</p>
                            <p className="text-[9px] text-[#8a919e] uppercase tracking-widest opacity-60">System over-heat protection active</p>
                          </div>
                        </div>
                     ) : (
                       <>
                         <X className="text-red-500 h-8 w-8" />
                         <p className="px-4 text-[10px] text-red-500 line-clamp-3">{errorMsg}</p>
                       </>
                     )}
                  </div>
                ) : result ? (
                  <>
                    <div className={`glow-green text-7xl font-black tracking-tighter ${result.signal === 'UP' ? 'text-[#00e676]' : 'text-[#ff4444]'}`}>
                      {result.signal}
                    </div>
                    <div className={`text-xs font-bold uppercase tracking-widest ${result.signal === 'UP' ? 'text-[#00e676]' : 'text-[#ff4444]'}`}>
                      {result.signal === 'UP' ? 'Call Asset' : 'Put Asset'}
                    </div>
                    <p className="max-w-xs text-[10px] font-light italic text-[#8a919e] leading-relaxed line-clamp-3">
                      {result.reasoning}
                    </p>
                  </>
                ) : (
                  <div className="py-10 opacity-20">
                     <div className="f-mono text-[10px] tracking-widest text-[#8a919e]">AWAITING INPUT...</div>
                  </div>
                )}
              </div>

              <div className="mt-4 flex w-full justify-around border-t border-[#242b38] pt-4">
                <div className="text-center">
                  <p className="mb-0.5 text-[8px] text-[#8a919e] font-bold">CONFIDENCE</p>
                  <p className="f-mono text-xl font-bold">
                    {result ? result.confidence : '00'}<span className="text-xs opacity-50">%</span>
                  </p>
                </div>
                <div className="h-8 w-[1px] bg-[#242b38]"></div>
                <div className="text-center">
                  <p className="mb-0.5 text-[8px] text-[#8a919e] font-bold">LATENCY</p>
                  <p className="f-mono text-xl font-bold">04<span className="text-xs opacity-50">ms</span></p>
                </div>
              </div>
            </div>

            {/* Input Controls - Vertical Container */}
            <div className="glass-card flex flex-col gap-3 rounded-2xl p-4">
              <div 
                className="group relative flex h-32 cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-[#384356] bg-black/40 transition-all hover:border-[#00e676]/50"
                onClick={() => fileInputRef.current?.click()}
              >
                {image ? (
                  <div className="relative h-full w-full">
                    <img src={image} alt="Preview" className="h-full w-full object-contain p-2" />
                    <button 
                      onClick={(e) => { e.stopPropagation(); setImage(null); }}
                      className="absolute top-2 right-2 rounded-full bg-black/50 p-1 hover:bg-red-500"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2 text-[#8a919e]">
                    <CloudArrowUp size={24} />
                    <span className="text-[10px] font-black uppercase tracking-widest">Upload Chart</span>
                  </div>
                )}
                <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileChange} />
              </div>

              <div className="flex overflow-hidden rounded-xl border border-[#384356] bg-[#1e2330]">
                <input 
                  type="text" 
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="অতিরিক্ত মার্কেট তথ্য..."
                  className="w-full bg-transparent px-4 py-3 text-[11px] text-white focus:outline-none placeholder:text-[#8a919e]/50"
                />
                <button 
                  onClick={runAnalysis}
                  disabled={analyzing || retryTimer !== null || (!image && !chatInput)}
                  className="bg-[#00e676] px-4 text-black transition-opacity hover:opacity-90 disabled:opacity-50 disabled:bg-[#8a919e]"
                >
                  {analyzing ? <Loader2 size={16} className="animate-spin" /> : retryTimer !== null ? <span className="text-[10px] font-bold opacity-50">{retryTimer}s</span> : (
                    <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z"></path>
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Trajectory Small Card */}
            <div className="glass-card flex h-24 gap-4 overflow-hidden rounded-2xl p-4">
              <div className="flex-1">
                <p className="mb-2 text-[8px] text-[#8a919e] uppercase font-bold tracking-widest">Market Flow</p>
                <div className="flex h-8 items-end gap-1">
                   {[0.3, 0.5, 0.4, 0.7, 0.9].map((h, i) => (
                    <div key={i} className="w-full bg-[#00e676]" style={{ height: `${h * 100}%`, opacity: h * 0.8 }}></div>
                   ))}
                </div>
              </div>
              <div className="flex w-28 flex-col items-center justify-center rounded-xl border border-[#242b38] bg-[#0b0e14] p-2 text-center">
                <p className="text-[7px] text-[#8a919e] uppercase font-bold tracking-widest text-shadow-sm shadow-[#00e676]/20">Profit</p>
                <p className="text-xs font-black text-white">$12.4K</p>
                <span className="mt-1 rounded-full bg-[#00e676]/10 px-2 py-0.5 text-[7px] text-[#00e676] font-bold">+14%</span>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="flex h-10 shrink-0 items-center justify-center border-t border-[#242b38] bg-[#0b0e14] px-8 text-[10px] tracking-widest text-[#8a919e] uppercase">
        <div className="flex gap-12">
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00e676]"></span>
            System: Stable
          </span>
          <span>Market: Open</span>
          <span>Latency: 04ms</span>
        </div>
      </footer>

      {/* Profile Modal */}
      <AnimatePresence>
        {showProfileModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-md rounded-2xl bg-[#161a23] p-8 shadow-2xl border border-[#242b38]"
            >
              <h2 className="mb-6 text-xl font-bold">এডিট প্রোফাইল</h2>
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <label className="text-sm text-[#8a919e]">আপনার নাম</label>
                  <input 
                    type="text" 
                    defaultValue={profile?.displayName} 
                    className="w-full rounded-xl border border-[#384356] bg-[#0b0e14] px-4 py-3 text-sm focus:border-[#00e676] focus:outline-none" 
                    onBlur={(e) => updateDoc(doc(db, 'users', profile!.uid), { displayName: e.target.value })}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-sm text-[#8a919e]">পাবলিক স্ট্যাটাস</label>
                  <div className="flex items-center gap-2 rounded-lg bg-[#1e2330] p-4 text-sm">
                    {profile?.isPro ? (
                      <><CheckCircle2 className="text-[#00e676]" /> <span className="font-bold text-[#00e676]">PRO MEMBER</span></>
                    ) : (
                      <><div className="h-2 w-2 rounded-full bg-red-500" /> <span className="text-[#8a919e]">FREE PLAN</span></>
                    )}
                  </div>
                </div>
                <div className="mt-6 flex gap-3">
                  <button onClick={handleLogout} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-500/10 py-3 font-semibold text-red-500 hover:bg-red-500/20">
                    <LogOut size={18} /> Logout
                  </button>
                  <button onClick={() => setShowProfileModal(false)} className="flex-1 rounded-xl bg-[#384356] py-3 font-semibold hover:bg-[#4a566b]">
                    বন্ধ করুন
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Admin Dashboard Modal */}
      <AnimatePresence>
        {showAdminModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 backdrop-blur-sm overflow-y-auto">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-2xl rounded-2xl bg-[#161a23] p-8 shadow-2xl border border-[#242b38] my-auto"
            >
              <div className="mb-6 flex items-center justify-between">
                <h2 className="text-xl font-bold">অ্যাডমিন ড্যাশবোর্ড</h2>
                <button onClick={() => setShowAdminModal(false)} className="text-[#8a919e] hover:text-white"><X /></button>
              </div>

              <div className="grid gap-8">
                <div className="flex flex-col gap-2">
                  <label className="text-sm text-[#8a919e]">বিকাশ নাম্বার পরিবর্তন করুন</label>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      id="newBkashNum"
                      defaultValue={adminSettings.bkashNumber} 
                      className="w-full rounded-xl border border-[#384356] bg-[#0b0e14] px-4 py-3 text-sm focus:border-[#00e676] focus:outline-none" 
                    />
                    <button 
                      onClick={() => updateBkashNum((document.getElementById('newBkashNum') as HTMLInputElement).value)}
                      className="rounded-xl bg-[#00e676] px-6 py-2 text-sm font-bold text-black"
                    >
                      Update
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="mb-4 text-xs font-semibold tracking-widest text-[#8a919e] uppercase">সাম্প্রতিক পেমেন্ট রিকোয়েস্ট</h3>
                  <div className="max-h-64 overflow-y-auto rounded-xl bg-[#0b0e14] p-2">
                    {pendingPayments.length === 0 ? (
                      <p className="py-8 text-center text-sm text-[#8a919e]">কোনো পেমেন্ট ডাটা নেই</p>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {pendingPayments.map((p: any) => (
                          <div key={p.id} className="flex items-center justify-between rounded-lg bg-[#1e2330] p-4 text-sm">
                            <div className="flex flex-col gap-1">
                              <div className="font-bold">{p.userEmail}</div>
                              <div className="text-xs text-[#8a919e]">
                                From: {p.senderNumber} | TrxID: {p.trxId} | {p.amount} BDT
                              </div>
                              <div className={`text-[10px] uppercase font-bold ${p.status === 'approved' ? 'text-[#00e676]' : p.status === 'rejected' ? 'text-red-500' : 'text-yellow-500'}`}>
                                Status: {p.status}
                              </div>
                            </div>
                            {p.status === 'pending' && (
                              <div className="flex gap-2">
                                <button 
                                  onClick={() => approvePayment(p.id, p.userId)}
                                  className="rounded bg-[#00e676] px-3 py-1 text-xs font-bold text-black hover:bg-[#00c865]"
                                >
                                  Approve
                                </button>
                                <button 
                                  onClick={() => rejectPayment(p.id, p.userId)}
                                  className="rounded bg-red-500 px-3 py-1 text-xs font-bold text-white hover:bg-red-600"
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PaymentWall({ adminNumber, onSubmit }: { adminNumber: string, onSubmit: (e: React.FormEvent<HTMLFormElement>) => void }) {
  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className="mx-auto w-full max-w-md"
    >
      <div className="bkash-gradient relative overflow-hidden rounded-2xl p-8 shadow-2xl">
        <div className="absolute -top-4 -right-4 opacity-10">
          <svg className="h-24 w-24" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"></path>
          </svg>
        </div>
        
        <p className="mb-2 text-[10px] font-bold tracking-wider text-white uppercase opacity-80">Account Activation</p>
        <h4 className="mb-6 text-xl font-bold leading-tight text-white">বিকাশ পেমেন্ট গেটওয়ে</h4>
        
        <div className="mb-6 rounded bg-black/20 p-4">
          <p className="mb-1 text-[10px] text-white opacity-70 uppercase tracking-widest">Merchant Number</p>
          <p className="f-mono text-lg font-bold text-white">{adminNumber}</p>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-white uppercase opacity-70">বিকাশ নাম্বার</label>
            <input 
              type="text" 
              name="senderNumber" 
              placeholder="017XXXXXXXX" 
              className="w-full rounded border-none bg-white/10 p-3 text-sm text-white outline-none placeholder:text-white/30" 
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-white uppercase opacity-70">ট্রানজেকশন আইডি</label>
            <input 
              type="text" 
              name="trxId" 
              placeholder="8X7Y6Z..." 
              className="w-full rounded border-none bg-white/10 p-3 text-sm text-white outline-none placeholder:text-white/30" 
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-white uppercase opacity-70">টাকার পরিমাণ</label>
            <input 
              type="number" 
              name="amount" 
              placeholder="BDT" 
              className="w-full rounded border-none bg-white/10 p-3 text-sm text-white outline-none placeholder:text-white/30" 
            />
          </div>
          <button className="mt-4 w-full rounded bg-white py-3 text-xs font-black tracking-widest text-[#d12053] uppercase shadow-lg transition-transform hover:scale-[1.02] active:scale-95">
            পেমেন্ট সাবমিট করুন
          </button>
        </form>
      </div>

      <div className="glass-card mt-4 flex items-center gap-4 rounded-xl p-5">
        <User className="text-[#8a919e]" />
        <div>
          <h4 className="text-sm font-bold text-white">Need Support?</h4>
          <p className="text-[10px] text-[#8a919e]">Contact support if payment takes longer than 15 mins.</p>
        </div>
      </div>
    </motion.div>
  );
}
