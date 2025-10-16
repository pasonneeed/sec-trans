import React, { useEffect, useRef } from "react";
import { InMemoryStorageProvider, useInMemoryStorage } from "@/hooks/useInMemoryStorage";
import { MetaMaskProvider } from "@/hooks/metamask/useMetaMaskProvider";
import { MetaMaskEthersSignerProvider, useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useFhevm } from "@/fhevm/useFhevm";
import { useSecTrans } from "@/fhevm/useSecTrans";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Badge } from "../components/ui/Badge";
import { Wallet, Store, RefreshCw, ShoppingCart, DollarSign, Trash2, Edit } from "lucide-react";

export const MarketPageInner: React.FC = () => {
  const { storage } = useInMemoryStorage();
  const { provider, chainId, accounts, isConnected, connect, ethersSigner, ethersReadonlyProvider, sameChain, sameSigner, initialMockChains } = useMetaMaskEthersSigner();
  const { instance, status, error } = useFhevm({ provider, chainId, initialMockChains, enabled: true });
  const sec = useSecTrans({ instance, fhevmDecryptionSignatureStorage: storage, eip1193Provider: provider, chainId, ethersSigner, ethersReadonlyProvider, sameChain, sameSigner });

  const nameRef = useRef<HTMLInputElement>(null);
  const priceRef = useRef<HTMLInputElement>(null);
  const tokenIdRef = useRef<HTMLInputElement>(null);
  const newPriceRef = useRef<HTMLInputElement>(null);

  useEffect(() => { sec.refreshAllItems(); }, [sec.refreshAllItems]);

  const getFhevmStatus = () => {
    if (error) return 'error';
    if (status === 'loading') return 'pending';
    if (status === 'ready') return 'success';
    return 'pending';
  };

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 to-secondary-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full text-center animate-fade-in">
          <div className="mb-6">
            <Wallet className="w-16 h-16 mx-auto text-primary-600 mb-4" />
            <h1 className="text-2xl font-bold text-gray-900 mb-2">NFT Marketplace</h1>
            <p className="text-gray-600">Connect your MetaMask wallet to access the marketplace</p>
          </div>
          <Button onClick={connect} size="lg" className="w-full">
            <Wallet className="w-5 h-5 mr-2" />
            Connect MetaMask
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">NFT Marketplace</h1>
          <p className="text-gray-600">Mint, list, and trade NFTs using FHEVM technology</p>
        </div>

        {/* Status Card */}
        <Card title="Connection Status" className="animate-slide-up">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-500">Chain ID</label>
              <p className="text-lg font-semibold text-gray-900">{chainId}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-500">Account</label>
              <p className="text-sm font-mono text-gray-900 truncate" title={accounts?.[0]}>
                {accounts?.[0]?.slice(0, 6)}...{accounts?.[0]?.slice(-4)}
              </p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-500">FHEVM Status</label>
              <div className="flex items-center mt-1">
                <Badge variant={getFhevmStatus()}>
                  {status} {error ? `(${error.message})` : ""}
                </Badge>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-500">Contract</label>
              <p className="text-sm text-gray-900">
                {sec.contractAddress ? (
                  <span className="text-green-600 font-medium">Deployed</span>
                ) : (
                  <span className="text-orange-600 font-medium">Not Deployed</span>
                )}
              </p>
            </div>
          </div>
        </Card>

        {/* Mint and List */}
        <Card title="Mint & List NFT" subtitle="Create and list a new NFT in the marketplace" className="animate-slide-up" style={{ animationDelay: '0.1s' }}>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                ref={nameRef}
                label="NFT Name"
                placeholder="Enter NFT name"
              />
              <Input
                ref={priceRef}
                label="Price (wei)"
                placeholder="Enter price in wei"
                type="number"
                min="1"
              />
            </div>
            <Button
              onClick={() => {
                const name = String(nameRef.current?.value ?? "").trim();
                const priceWei = BigInt(priceRef.current?.value ?? "0");
                if (!name || priceWei <= 0n) return;
                sec.mintAndList({ name, priceWei });
              }}
              className="w-full"
              loading={sec.isMutating}
            >
              <Store className="w-4 h-4 mr-2" />
              Mint & List NFT
            </Button>
          </div>
        </Card>

        {/* Marketplace */}
        <Card title="Marketplace Items" subtitle="Browse and purchase available NFTs" className="animate-slide-up" style={{ animationDelay: '0.2s' }}>
          <div className="mb-4">
            <Button
              onClick={() => sec.refreshAllItems()}
              variant="secondary"
              loading={sec.isRefreshing}
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Refresh Items
            </Button>
          </div>
          
          <div className="space-y-4">
            {sec.items.length === 0 ? (
              <div className="text-center py-8">
                <Store className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                <p className="text-gray-500">No items available in the marketplace</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {sec.items.map((item) => (
                  <Card key={item.tokenId} hover className="relative">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="font-semibold text-gray-900">#{item.tokenId}</h3>
                        <p className="text-lg font-medium text-gray-900">{item.name}</p>
                      </div>
                      <Badge variant={item.listed ? "success" : "pending"}>
                        {item.listed ? "Listed" : "Unlisted"}
                      </Badge>
                    </div>
                    
                    <div className="space-y-2 mb-4">
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-500">Price:</span>
                        <span className="font-medium">{String(item.priceWei)} wei</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-500">Seller:</span>
                        <span className="text-sm font-mono" title={item.seller}>
                          {item.seller?.slice(0, 6)}...{item.seller?.slice(-4)}
                        </span>
                      </div>
                    </div>
                    
                    {item.listed && (
                      <Button
                        onClick={() => sec.buy(item.tokenId, item.priceWei)}
                        className="w-full"
                        variant="primary"
                      >
                        <ShoppingCart className="w-4 h-4 mr-2" />
                        Buy NFT
                      </Button>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* Manage Listings */}
        <Card title="Manage Listings" subtitle="Relist or delist your NFTs" className="animate-slide-up" style={{ animationDelay: '0.3s' }}>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                ref={tokenIdRef}
                label="Token ID"
                placeholder="Enter token ID"
                type="number"
                min="0"
              />
              <Input
                ref={newPriceRef}
                label="New Price (wei)"
                placeholder="Enter new price in wei"
                type="number"
                min="1"
              />
            </div>
            <div className="flex gap-4">
              <Button
                onClick={() => {
                  const id = Number(tokenIdRef.current?.value ?? "0");
                  if (!Number.isFinite(id)) return;
                  sec.delist(id);
                }}
                variant="danger"
                className="flex-1"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delist NFT
              </Button>
              <Button
                onClick={() => {
                  const id = Number(tokenIdRef.current?.value ?? "0");
                  const p = BigInt(newPriceRef.current?.value ?? "0");
                  if (!Number.isFinite(id) || p <= 0n) return;
                  sec.relist(id, p);
                }}
                variant="secondary"
                className="flex-1"
              >
                <Edit className="w-4 h-4 mr-2" />
                Relist NFT
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export const MarketPage: React.FC = () => {
  return (
    <InMemoryStorageProvider>
      <MetaMaskProvider>
        <MetaMaskEthersSignerProvider initialMockChains={{ 31337: "http://localhost:8545" }}>
          <MarketPageInner />
        </MetaMaskEthersSignerProvider>
      </MetaMaskProvider>
    </InMemoryStorageProvider>
  );
};

export default MarketPage;


