import React, { useState } from "react";
import { Navigation } from "./components/Navigation";
import { HomePage } from "./components/HomePage";
import { MarketPageInner } from "./pages/Market";
import { InMemoryStorageProvider } from "@/hooks/useInMemoryStorage";
import { MetaMaskProvider } from "@/hooks/metamask/useMetaMaskProvider";
import { MetaMaskEthersSignerProvider } from "@/hooks/metamask/useMetaMaskEthersSigner";

export type PageType = 'home' | 'market';

export const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<PageType>('home');

  const renderCurrentPage = () => {
    switch (currentPage) {
      case 'home':
        return <HomePage />;
      case 'market':
        return (
          <InMemoryStorageProvider>
            <MetaMaskProvider>
              <MetaMaskEthersSignerProvider initialMockChains={{ 31337: "http://localhost:8545" }}>
                <MarketPageInner />
              </MetaMaskEthersSignerProvider>
            </MetaMaskProvider>
          </InMemoryStorageProvider>
        );
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation currentPage={currentPage} onNavigate={setCurrentPage} />
      <main className="animate-fade-in">
        {renderCurrentPage()}
      </main>
    </div>
  );
};

export default App;


