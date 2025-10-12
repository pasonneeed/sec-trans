import React, { useRef } from "react";
import { InMemoryStorageProvider, useInMemoryStorage } from "@/hooks/useInMemoryStorage";
import { MetaMaskProvider } from "@/hooks/metamask/useMetaMaskProvider";
import { MetaMaskEthersSignerProvider, useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useFhevm } from "@/fhevm/useFhevm";
import { useSecTrans } from "@/fhevm/useSecTrans";
import { Card } from "./ui/Card";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { Badge } from "./ui/Badge";
import { Wallet, Eye, EyeOff, Plus, Minus } from "lucide-react";

const HomePageInner: React.FC = () => {
  const { storage } = useInMemoryStorage();
  const { provider, chainId, accounts, isConnected, connect, ethersSigner, ethersReadonlyProvider, sameChain, sameSigner, initialMockChains } = useMetaMaskEthersSigner();
  const { instance, status, error } = useFhevm({ provider, chainId, initialMockChains, enabled: true });

  const tokenIdRef = useRef<HTMLInputElement>(null);
  const deltaRef = useRef<HTMLInputElement>(null);

  const sec = useSecTrans({
    instance,
    fhevmDecryptionSignatureStorage: storage,
    eip1193Provider: provider,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
  });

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
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Welcome to SecTrans</h1>
            <p className="text-gray-600">Connect your MetaMask wallet to access homomorphic encryption features</p>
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
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Homomorphic View Counter</h1>
          <p className="text-gray-600">Securely manage encrypted view counts using FHEVM</p>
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

        {/* View Handle Operations */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card title="Get View Handle" subtitle="Retrieve encrypted view count handle" className="animate-slide-up" style={{ animationDelay: '0.1s' }}>
            <div className="space-y-4">
              <Input
                ref={tokenIdRef}
                label="Token ID"
                placeholder="Enter token ID"
                type="number"
                min="0"
              />
              <Button
                disabled={!sec.canGetViews}
                loading={sec.isRefreshing}
                onClick={() => {
                  const id = Number(tokenIdRef.current?.value ?? "0");
                  if (!Number.isFinite(id)) return;
                  sec.refreshViewsHandle(id);
                }}
                className="w-full"
              >
                <Eye className="w-4 h-4 mr-2" />
                Get View Handle
              </Button>
            </div>
          </Card>

          <Card title="Decrypt Views" subtitle="Decrypt the encrypted view count" className="animate-slide-up" style={{ animationDelay: '0.2s' }}>
            <div className="space-y-4">
              <div className="p-3 bg-gray-50 rounded-lg">
                <label className="text-sm font-medium text-gray-500">Handle</label>
                <p className="text-sm font-mono text-gray-900 break-all">
                  {sec.handle || "No handle retrieved"}
                </p>
              </div>
              <div className="p-3 bg-gray-50 rounded-lg">
                <label className="text-sm font-medium text-gray-500">Decrypted Value</label>
                <p className="text-lg font-semibold text-gray-900">
                  {sec.clear !== undefined ? (typeof sec.clear === 'bigint' ? sec.clear.toString() : String(sec.clear)) : "Not decrypted"}
                </p>
              </div>
              <Button
                disabled={!sec.canDecrypt}
                loading={sec.isDecrypting}
                onClick={() => {
                  const id = Number(tokenIdRef.current?.value ?? "0");
                  if (!Number.isFinite(id)) return;
                  sec.decryptViewsHandle(id);
                }}
                variant="secondary"
                className="w-full"
              >
                <EyeOff className="w-4 h-4 mr-2" />
                Decrypt Views
              </Button>
            </div>
          </Card>
        </div>

        {/* Add Views */}
        <Card title="Homomorphic Addition" subtitle="Add to the encrypted view count" className="animate-slide-up" style={{ animationDelay: '0.3s' }}>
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
                ref={deltaRef}
                label="Increment Amount"
                placeholder="Amount to add (> 0)"
                type="number"
                min="1"
              />
            </div>
            <Button
              disabled={!sec.canAddViews}
              loading={sec.isMutating}
              onClick={() => {
                const id = Number(tokenIdRef.current?.value ?? "0");
                const delta = Number(deltaRef.current?.value ?? "0");
                if (!Number.isFinite(id) || !Number.isFinite(delta)) return;
                sec.addViews(id, delta);
              }}
              className="w-full"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Views Homomorphically
            </Button>
          </div>
        </Card>

        {/* Status Messages */}
        {sec.message && (
          <Card className="animate-slide-up" style={{ animationDelay: '0.4s' }}>
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-medium text-gray-900">Operation Status</h4>
                <p className="text-gray-600 mt-1">{sec.message}</p>
              </div>
              <div className="flex space-x-2">
                {sec.isRefreshing && <Badge variant="pending">Refreshing</Badge>}
                {sec.isDecrypting && <Badge variant="pending">Decrypting</Badge>}
                {sec.isMutating && <Badge variant="pending">Processing</Badge>}
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};

export const HomePage: React.FC = () => {
  return (
    <InMemoryStorageProvider>
      <MetaMaskProvider>
        <MetaMaskEthersSignerProvider initialMockChains={{ 31337: "http://localhost:8545" }}>
          <HomePageInner />
        </MetaMaskEthersSignerProvider>
      </MetaMaskProvider>
    </InMemoryStorageProvider>
  );
};
