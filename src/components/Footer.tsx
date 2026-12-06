import React, { useState } from 'react';
import { 
  Play, 
  Send, 
  Check, 
  Sparkles, 
  Instagram, 
  Twitter, 
  Youtube, 
  ShieldAlert, 
  Heart,
  Globe
} from 'lucide-react';
import { ActiveTab } from '../types';

interface FooterProps {
  onNavigate: (tab: ActiveTab) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) return;
    setSubscribed(true);
    setTimeout(() => {
      setEmail('');
      setSubscribed(false);
    }, 3500);
  };

  return (
    <footer className="relative w-full max-w-full bg-slate-950 text-white overflow-hidden pt-12 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:pb-14">
      
      {/* Wave top banner inspired by the "Stay in Style" banner from the reference image */}
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-12 sm:mb-16">
        <div className="relative rounded-[24px] sm:rounded-[30px] bg-gradient-to-r from-[#168BE8] via-[#1b93f5] to-[#1272bf] p-5 min-[375px]:p-6 sm:p-10 lg:p-12 overflow-hidden shadow-2xl flex flex-col lg:flex-row items-center justify-between gap-6">
          
          {/* Decorative shapes */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-[#FFC928]/25 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -bottom-10 -left-10 w-48 h-48 bg-[#F04444]/20 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 min-w-0 text-center lg:text-left space-y-1">
            <span className="font-hand font-bold text-3xl sm:text-4xl text-[#FFC928]">
              Stay Inspired
            </span>
            <h3 className="font-display font-black text-2xl sm:text-3xl text-white tracking-tight">
              Get Weekly Trending Drops & Creator Highlights
            </h3>
            <p className="text-xs sm:text-sm text-sky-100 max-w-md">
              Be the first to know about viral premieres, new features, and creator grants.
            </p>
          </div>

          {/* Email Newsletter Input Form */}
          <form 
            onSubmit={handleSubscribe} 
            className="relative z-10 w-full max-w-md flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-w-0 flex-1 px-5 py-3 rounded-full bg-white text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FFC928] shadow-sm"
            />
            <button
              type="submit"
              className="px-7 py-3 rounded-full bg-[#F04444] hover:bg-[#db3232] text-white font-bold text-sm shadow-md shadow-red-600/30 transition-all active:scale-95 flex items-center justify-center gap-1.5 shrink-0"
            >
              {subscribed ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Joined TRIBE!</span>
                </>
              ) : (
                <>
                  <span>Join CIRCLE</span>
                  <Send className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>

        </div>
      </div>

      {/* Main Footer Content */}
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-5 gap-8 pb-12 border-b border-slate-800">
          
          {/* Col 1: CHENLLA Brand */}
          <div className="min-[360px]:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#168BE8] via-[#7C3AED] to-[#F04444] p-0.5 shadow-md">
                <div className="w-full h-full bg-white rounded-[10px] flex items-center justify-center">
                  <Play className="w-4 h-4 text-[#168BE8] fill-[#168BE8] ml-0.5" />
                </div>
              </div>
              <span className="font-display font-black text-2xl tracking-tight text-white">
                CHEN<span className="text-[#168BE8]">L</span><span className="text-[#F04444]">L</span><span className="text-[#FFC928]">A</span>
              </span>
            </div>

            <p className="font-hand font-bold text-xl text-[#FFC928]">
              "Watch. Create. Share."
            </p>

            <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
              CHENLLA is the premier video sharing platform where creators tell authentic stories, discover global audiences, and stream in crisp 4K 60FPS.
            </p>

            {/* Social Icons */}
            <div className="flex items-center gap-3 pt-2">
              {[
                { icon: Youtube, label: 'YouTube' },
                { icon: Twitter, label: 'X / Twitter' },
                { icon: Instagram, label: 'Instagram' },
                { icon: Globe, label: 'Web' },
              ].map(({ icon: Icon, label }, i) => (
                <button
                  key={i}
                  aria-label={label}
                  className="w-8 h-8 rounded-full bg-slate-900 hover:bg-[#168BE8] border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
                >
                  <Icon className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>

          {/* Col 2: Discovery */}
          <div>
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-300 mb-3">
              Discovery
            </h4>
            <ul className="space-y-2 text-xs text-slate-400 font-medium">
              <li><button onClick={() => onNavigate('explore')} className="hover:text-white transition-colors">Explore</button></li>
              <li><button onClick={() => onNavigate('categories')} className="hover:text-white transition-colors">Categories</button></li>
              <li><button onClick={() => onNavigate('trending')} className="hover:text-white transition-colors">Trending Now</button></li>
              <li><button onClick={() => onNavigate('creators')} className="hover:text-white transition-colors">Creators Spotlight</button></li>
              <li><button onClick={() => onNavigate('explore')} className="hover:text-white transition-colors">4K Premieres</button></li>
            </ul>
          </div>

          {/* Col 3: Company */}
          <div>
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-300 mb-3">
              Company
            </h4>
            <ul className="space-y-2 text-xs text-slate-400 font-medium">
              <li><a href="#about" className="hover:text-white transition-colors">About Us</a></li>
              <li><a href="#contact" className="hover:text-white transition-colors">Contact</a></li>
              <li><a href="#press" className="hover:text-white transition-colors">Newsroom</a></li>
              <li><a href="#careers" className="hover:text-white transition-colors">Careers</a></li>
              <li><a href="#brand" className="hover:text-white transition-colors">Brand Assets</a></li>
            </ul>
          </div>

          {/* Col 4: Trust & Legal */}
          <div>
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-300 mb-3">
              Policy & Safety
            </h4>
            <ul className="space-y-2 text-xs text-slate-400 font-medium">
              <li><a href="#help" className="hover:text-white transition-colors">Help Center</a></li>
              <li><a href="#guidelines" className="hover:text-white transition-colors">CIRCLE Guidelines</a></li>
              <li><a href="#privacy" className="hover:text-white transition-colors">Privacy Policy</a></li>
              <li><a href="#terms" className="hover:text-white transition-colors">Terms of Service</a></li>
              <li><a href="#copyright" className="hover:text-white transition-colors">Copyright & DMCA</a></li>
              <li><a href="#safety" className="hover:text-white transition-colors">Safety Center</a></li>
            </ul>
          </div>

        </div>

        {/* Bottom copyright */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} CHENLLA Inc. All rights reserved.</p>
          <div className="flex items-center gap-1">
            <span>Crafted for creators worldwide with</span>
            <Heart className="w-3.5 h-3.5 text-[#F04444] fill-current" />
          </div>
        </div>

      </div>

    </footer>
  );
};
