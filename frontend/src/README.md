# SecTrans Frontend

This frontend follows the official FHEVM template patterns:
- Relayer SDK to create the FHEVM instance (`useFhevm`)
- EIP-712 decryption signatures via `FhevmDecryptionSignature.loadOrSign()`
- Testnet decryption of handles using `instance.userDecrypt()`

Entry points:
- `src/App.tsx`: minimal demo for encrypted views and decryption
- `src/pages/Market.tsx`: marketplace UI (list, buy, delist, relist)

FHEVM supported.


