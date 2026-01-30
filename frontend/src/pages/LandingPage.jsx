import React from 'react';
import { useNavigate } from 'react-router-dom';

const LandingPage = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col">
      {/* Navigation */}
      <nav className="fixed w-full bg-white/80 backdrop-blur-md border-b border-gray-100 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <span className="text-2xl font-bold bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-secondary)] bg-clip-text text-transparent">
                DocuMind AI
              </span>
            </div>
            <div className="flex items-center space-x-4">
              <button
                onClick={() => navigate('/login')}
                className="text-gray-600 hover:text-[var(--color-primary)] font-medium transition-colors duration-200 cursor-pointer"
              >
                Log In
              </button>
              <button
                onClick={() => navigate('/signup')}
                className="bg-[var(--color-cta)] hover:bg-[var(--color-cta-hover)] text-white px-5 py-2 rounded-full font-medium transition-colors duration-200 shadow-lg shadow-orange-500/20 cursor-pointer"
              >
                Sign Up
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="flex-grow pt-24 pb-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <div className="space-y-4">
            <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-slate-900 leading-tight">
              Unlock Knowledge from <br />
              <span className="text-[var(--color-primary)]">Any Document</span>
            </h1>
            <p className="text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed">
              Upload PDFs, audio, or video files and get instant answers with timestamped references.
              Powered by advanced AI to streamline your research.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <button
              onClick={() => navigate('/signup')}
              className="w-full sm:w-auto px-8 py-4 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-lg font-semibold rounded-xl shadow-xl shadow-blue-500/20 transition-all duration-200 transform hover:-translate-y-1 cursor-pointer"
            >
              Get Started for Free
            </button>
          </div>

          {/* Social Proof / Stats */}
          <div className="pt-16 grid grid-cols-1 sm:grid-cols-3 gap-8 text-center border-t border-gray-100 max-w-3xl mx-auto">
            <div>
              <div className="text-3xl font-bold text-slate-900">10k+</div>
              <div className="text-sm text-slate-500 mt-1 uppercase tracking-wide font-medium">Documents Processed</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-slate-900">99%</div>
              <div className="text-sm text-slate-500 mt-1 uppercase tracking-wide font-medium">Accuracy Rate</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-slate-900">24/7</div>
              <div className="text-sm text-slate-500 mt-1 uppercase tracking-wide font-medium">AI Availability</div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-100 py-8">
        <div className="max-w-7xl mx-auto px-4 text-center text-slate-400 text-sm">
          &copy; {new Date().getFullYear()} DocuMind AI. All rights reserved.
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
