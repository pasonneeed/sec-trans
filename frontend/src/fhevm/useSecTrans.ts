import { ethers } from "ethers";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FhevmInstance } from "./fhevmTypes";
import { FhevmDecryptionSignature } from "./FhevmDecryptionSignature";
import { GenericStringStorage } from "./GenericStringStorage";
import { SecTransAddresses } from "@/abi/SecTransAddresses";
import { SecTransABI } from "@/abi/SecTransABI";

export type ClearValueType = { handle: string; clear: string | bigint | boolean };

type ContractInfo = {
  abi: typeof SecTransABI.abi;
  address?: `0x${string}`;
  chainId?: number;
  chainName?: string;
};

export type MarketItem = {
  tokenId: number;
  seller: string;
  priceWei: bigint;
  name: string;
  description: string;
  image: string;
  listed: boolean;
};

function getContractByChainId(chainId: number | undefined): ContractInfo {
  const abi = SecTransABI.abi;
  if (!chainId) return { abi };
  const entry = SecTransAddresses[chainId.toString() as keyof typeof SecTransAddresses];
  if (!entry || !("address" in entry) || entry.address === ethers.ZeroAddress) {
    return { abi, chainId };
  }
  return { address: entry.address as `0x${string}`, chainId: entry.chainId ?? chainId, chainName: entry.chainName, abi };
}

export const useSecTrans = (parameters: {
  instance: FhevmInstance | undefined;
  fhevmDecryptionSignatureStorage: GenericStringStorage;
  eip1193Provider: ethers.Eip1193Provider | undefined;
  chainId: number | undefined;
  ethersSigner: ethers.JsonRpcSigner | undefined;
  ethersReadonlyProvider: ethers.ContractRunner | undefined;
  sameChain: React.RefObject<(chainId: number | undefined) => boolean>;
  sameSigner: React.RefObject<(ethersSigner: ethers.JsonRpcSigner | undefined) => boolean>;
}) => {
  const { instance, fhevmDecryptionSignatureStorage, chainId, ethersSigner, ethersReadonlyProvider, sameChain, sameSigner } = parameters;

  const [message, setMessage] = useState<string>("");
  const [viewsHandle, setViewsHandle] = useState<string | undefined>(undefined);
  const [clearViews, setClearViews] = useState<ClearValueType | undefined>(undefined);
  const clearViewsRef = useRef<ClearValueType>(undefined);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isDecrypting, setIsDecrypting] = useState<boolean>(false);
  const [isMutating, setIsMutating] = useState<boolean>(false);
  const isRefreshingRef = useRef<boolean>(false);
  const isDecryptingRef = useRef<boolean>(false);
  const isMutatingRef = useRef<boolean>(false);
  const contractRef = useRef<ContractInfo | undefined>(undefined);

  // Marketplace states
  const [items, setItems] = useState<MarketItem[]>([]);

  const contract = useMemo(() => {
    const c = getContractByChainId(chainId);
    contractRef.current = c;
    if (!c.address) {
      setMessage(`SecTrans deployment not found for chainId=${chainId}.`);
    } else {
      // 清理初始渲染阶段遗留的信息（例如 chainId 仍为 undefined 时设置的提示）
      setMessage("");
    }
    return c;
  }, [chainId]);

  const isDeployed = useMemo(() => {
    if (!contract) return undefined;
    return Boolean(contract.address) && contract.address !== ethers.ZeroAddress;
  }, [contract]);

  const canGetViews = useMemo(() => {
    return contract.address && ethersReadonlyProvider && !isRefreshing;
  }, [contract.address, ethersReadonlyProvider, isRefreshing]);

  const refreshViewsHandle = useCallback((tokenId: number) => {
    if (isRefreshingRef.current) return;
    if (!contractRef.current || !contractRef.current?.address || !ethersReadonlyProvider) {
      setViewsHandle(undefined); return;
    }
    isRefreshingRef.current = true; setIsRefreshing(true);
    const thisAddress = contractRef.current.address;
    const thisChainId = contractRef.current.chainId;
    const c = new ethers.Contract(thisAddress!, contractRef.current.abi, ethersReadonlyProvider);
    c.getEncryptedViews(tokenId)
      .then((value: string) => {
        if ((sameChain.current?.(thisChainId) ?? true) && thisAddress === contractRef.current?.address) {
          setViewsHandle(value);
        }
        isRefreshingRef.current = false; setIsRefreshing(false);
      })
      .catch((e: unknown) => {
        setMessage("SecTrans.getEncryptedViews() failed! error=" + e);
        isRefreshingRef.current = false; setIsRefreshing(false);
      });
  }, [ethersReadonlyProvider, sameChain]);

  useEffect(() => {
    // no auto refresh to avoid spamming, user triggers with tokenId
  }, []);

  const canDecrypt = useMemo(() => {
    return contract.address && instance && ethersSigner && !isRefreshing && !isDecrypting && viewsHandle && viewsHandle !== ethers.ZeroHash && viewsHandle !== clearViews?.handle;
  }, [contract.address, instance, ethersSigner, isRefreshing, isDecrypting, viewsHandle, clearViews]);

  const decryptViewsHandle = useCallback((tokenId: number) => {
    if (isRefreshingRef.current || isDecryptingRef.current) return;
    if (!contract.address || !instance || !ethersSigner) return;
    if (viewsHandle === clearViewsRef.current?.handle) return;
    if (!viewsHandle) { setClearViews(undefined); clearViewsRef.current = undefined; return; }
    if (viewsHandle === ethers.ZeroHash) { setClearViews({ handle: viewsHandle, clear: BigInt(0) }); clearViewsRef.current = { handle: viewsHandle, clear: BigInt(0) }; return; }

    const thisChainId = chainId; const thisAddress = contract.address; const thisHandle = viewsHandle; const thisSigner = ethersSigner;
    isDecryptingRef.current = true; setIsDecrypting(true); setMessage("Start decrypt");
    const run = async () => {
      const isStale = () => thisAddress !== contractRef.current?.address || !(sameChain.current?.(thisChainId) ?? true) || !(sameSigner.current?.(thisSigner) ?? true);
      try {
        const sig = await FhevmDecryptionSignature.loadOrSign(
          instance,
          [contract.address as `0x${string}`],
          ethersSigner,
          fhevmDecryptionSignatureStorage
        );
        if (!sig) { setMessage("Unable to build FHEVM decryption signature"); return; }
        if (isStale()) { setMessage("Ignore FHEVM decryption"); return; }
        setMessage("Call FHEVM userDecrypt...");
        const res = await instance.userDecrypt(
          [{ handle: thisHandle, contractAddress: thisAddress! }],
          sig.privateKey,
          sig.publicKey,
          sig.signature,
          sig.contractAddresses,
          sig.userAddress,
          sig.startTimestamp,
          sig.durationDays
        );
        setMessage("FHEVM userDecrypt completed!");
        if (isStale()) { setMessage("Ignore FHEVM decryption"); return; }
        setClearViews({ handle: thisHandle, clear: res[thisHandle] });
        clearViewsRef.current = { handle: thisHandle, clear: res[thisHandle] };
        setMessage("Views clear value is " + clearViewsRef.current.clear);
      } finally {
        isDecryptingRef.current = false; setIsDecrypting(false);
      }
    };
    run();
  }, [fhevmDecryptionSignatureStorage, ethersSigner, contract.address, instance, viewsHandle, chainId, sameChain, sameSigner]);

  const canAddViews = useMemo(() => {
    return contract.address && instance && ethersSigner && !isRefreshing && !isMutating;
  }, [contract.address, instance, ethersSigner, isRefreshing, isMutating]);

  const addViews = useCallback((tokenId: number, delta: number) => {
    if (isRefreshingRef.current || isMutatingRef.current) return;
    if (!contract.address || !instance || !ethersSigner || delta === 0) return;
    const thisChainId = chainId; const thisAddress = contract.address; const thisSigner = ethersSigner;
    const c = new ethers.Contract(thisAddress!, contract.abi, thisSigner);
    const opMsg = `addViews(${tokenId}, ${delta})`;
    isMutatingRef.current = true; setIsMutating(true); setMessage(`Start ${opMsg}...`);
    const run = async () => {
      await new Promise((r) => setTimeout(r, 100));
      const isStale = () => thisAddress !== contractRef.current?.address || !(sameChain.current?.(thisChainId) ?? true) || !(sameSigner.current?.(thisSigner) ?? true);
      try {
        const input = instance.createEncryptedInput(thisAddress!, thisSigner.address);
        input.add32(Math.abs(delta));
        const enc = await input.encrypt();
        if (isStale()) { setMessage(`Ignore ${opMsg}`); return; }
        setMessage(`Call ${opMsg}...`);
        const tx: ethers.TransactionResponse = await c.addViews(tokenId, enc.handles[0], enc.inputProof);
        setMessage(`Wait for tx:${tx.hash}...`);
        const receipt = await tx.wait();
        setMessage(`${opMsg} completed status=${receipt?.status}`);
        if (isStale()) { setMessage(`Ignore ${opMsg}`); return; }
        refreshViewsHandle(tokenId);
      } catch {
        setMessage(`${opMsg} Failed!`);
      } finally {
        isMutatingRef.current = false; setIsMutating(false);
      }
    };
    run();
  }, [ethersSigner, contract.address, contract.abi, instance, chainId, refreshViewsHandle, sameChain, sameSigner]);

  ////////////////////////////////////////////////////////////////////////////
  // Marketplace read & write
  ////////////////////////////////////////////////////////////////////////////

  const canRead = useMemo(() => {
    return contract.address && ethersReadonlyProvider;
  }, [contract.address, ethersReadonlyProvider]);

  const readMaxTokenId = useCallback(async (): Promise<number> => {
    if (!canRead) return 0;
    const c = new ethers.Contract(contract.address!, contract.abi, ethersReadonlyProvider!);
    try {
      const max: bigint = await c.maxTokenId();
      return Number(max);
    } catch {
      return 0;
    }
  }, [canRead, contract.address, contract.abi, ethersReadonlyProvider]);

  const readItem = useCallback(async (tokenId: number): Promise<MarketItem | null> => {
    if (!canRead) return null;
    const c = new ethers.Contract(contract.address!, contract.abi, ethersReadonlyProvider!);
    try {
      const [seller, priceWei, name, description, image, listed] = await c.getItem(tokenId);
      return { tokenId, seller, priceWei: BigInt(priceWei), name, description, image, listed };
    } catch {
      return null;
    }
  }, [canRead, contract.address, contract.abi, ethersReadonlyProvider]);

  const refreshAllItems = useCallback(async () => {
    if (!canRead) return;
    const maxId = await readMaxTokenId();
    const arr: MarketItem[] = [];
    for (let id = 1; id <= maxId; id++) {
      const it = await readItem(id);
      if (it) arr.push(it);
    }
    setItems(arr);
  }, [canRead, readMaxTokenId, readItem]);

  const canWrite = useMemo(() => {
    return contract.address && ethersSigner;
  }, [contract.address, ethersSigner]);

  const mintAndList = useCallback(async (params: { name: string; description?: string; image?: string; priceWei: bigint; }) => {
    if (!canWrite) return;
    const c = new ethers.Contract(contract.address!, contract.abi, ethersSigner!);
    const tx = await c.mintAndList(params.name, params.description ?? "", params.image ?? "", params.priceWei);
    setMessage(`Wait tx ${tx.hash}...`);
    const rc = await tx.wait();
    setMessage(`mintAndList status=${rc?.status}`);
    await refreshAllItems();
  }, [canWrite, contract.address, contract.abi, ethersSigner, refreshAllItems]);

  const buy = useCallback(async (tokenId: number, priceWei: bigint) => {
    if (!canWrite) return;
    const c = new ethers.Contract(contract.address!, contract.abi, ethersSigner!);
    const tx = await c.buy(tokenId, { value: priceWei });
    setMessage(`Wait tx ${tx.hash}...`);
    const rc = await tx.wait();
    setMessage(`buy status=${rc?.status}`);
    await refreshAllItems();
  }, [canWrite, contract.address, contract.abi, ethersSigner, refreshAllItems]);

  const delist = useCallback(async (tokenId: number) => {
    if (!canWrite) return;
    const c = new ethers.Contract(contract.address!, contract.abi, ethersSigner!);
    const tx = await c.delist(tokenId);
    setMessage(`Wait tx ${tx.hash}...`);
    const rc = await tx.wait();
    setMessage(`delist status=${rc?.status}`);
    await refreshAllItems();
  }, [canWrite, contract.address, contract.abi, ethersSigner, refreshAllItems]);

  const relist = useCallback(async (tokenId: number, newPriceWei: bigint) => {
    if (!canWrite) return;
    const c = new ethers.Contract(contract.address!, contract.abi, ethersSigner!);
    const tx = await c.relist(tokenId, newPriceWei);
    setMessage(`Wait tx ${tx.hash}...`);
    const rc = await tx.wait();
    setMessage(`relist status=${rc?.status}`);
    await refreshAllItems();
  }, [canWrite, contract.address, contract.abi, ethersSigner, refreshAllItems]);

  return {
    contractAddress: contract.address,
    canGetViews,
    canDecrypt,
    canAddViews,
    refreshViewsHandle,
    decryptViewsHandle,
    addViews,
    isDeployed,
    isRefreshing,
    isDecrypting,
    isMutating,
    message,
    handle: viewsHandle,
    clear: clearViews?.clear,
    // Market
    items,
    refreshAllItems,
    mintAndList,
    buy,
    delist,
    relist,
    readItem,
    readMaxTokenId,
  };
};


