import React from 'react';
import { ShieldCheck, Store } from 'lucide-react';

interface NavigationProps {
  currentPage: 'home' | 'market';
  onNavigate: (page: 'home' | 'market') => void;
}

export const Navigation: React.FC<NavigationProps> = ({ currentPage, onNavigate }) => {
  return (
    <nav className="bg-white shadow-sm border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center">
            <div className="flex-shrink-0 flex items-center">
              <ShieldCheck className="h-8 w-8 text-primary-600" />
              <span className="ml-2 text-xl font-bold text-gray-900">SecTrans</span>
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            <button
              onClick={() => onNavigate('home')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                currentPage === 'home'
                  ? 'bg-primary-100 text-primary-700'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <ShieldCheck className="w-4 h-4 inline mr-2" />
              Home
            </button>
            <button
              onClick={() => onNavigate('market')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                currentPage === 'market'
                  ? 'bg-primary-100 text-primary-700'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <Store className="w-4 h-4 inline mr-2" />
              Marketplace
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
};
