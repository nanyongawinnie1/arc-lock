"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "lock", type: "function", stateMutability: "payable", inputs: [{ name: "durationDays", type: "uint256" }, { name: "label", type: "string" }], outputs: [] },
  { name: "unlock", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getMyVaults", type: "function", stateMutability: "view", inputs: [{ name: "user", type: "address" }], outputs: [{ type: "tuple[]", components: [{ name: "owner", type: "address" }, { name: "amount", type: "uint256" }, { name: "unlockAt", type: "uint256" }, { name: "label", type: "string" }, { name: "withdrawn", type: "bool" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "getMyVaultIds", type: "function", stateMutability: "view", inputs: [{ name: "user", type: "address" }], outputs: [{ type: "uint256[]" }] },
] as const;

function Countdown({ unlockAt }: { unlockAt: bigint }) {
  const [txt, setTxt] = useState("");
  useEffect(() => {
    const update = () => {
      const diff = Number(unlockAt) * 1000 - Date.now();
      if (diff <= 0) { setTxt("Unlocked!"); return; }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      setTxt(d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m`);
    };
    update();
    const id = setInterval(update, 60000);
    return () => clearInterval(id);
  }, [unlockAt]);
  return <span>{txt}</span>;
}

export default function App() {
  const { address, isConnected } = useAccount();
  const [amount, setAmount] = useState("10");
  const [days, setDays] = useState("30");
  const [label, setLabel] = useState("");

  const { data: vaults, refetch: refetchVaults } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyVaults", args: address ? [address] : undefined, query: { enabled: !!address } });
  const { data: vaultIds, refetch: refetchIds } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyVaultIds", args: address ? [address] : undefined, query: { enabled: !!address } });

  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });

  useEffect(() => {
    if (!isSuccess) return;
    refetchVaults(); refetchIds();
    setAmount("10"); setDays("30"); setLabel(""); reset();
  }, [isSuccess]); // eslint-disable-line

  const busy = isPending || isConfirming;
  const now = BigInt(Math.floor(Date.now() / 1000));
  const totalLocked = vaults?.filter(v => !v.withdrawn).reduce((acc, v) => acc + v.amount, 0n) ?? 0n;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🔒</span>
          <span className="font-bold text-lg">Arc Lock</span>
          {totalLocked > 0n && <span className="text-xs bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 px-2 py-0.5 rounded-full">{formatEther(totalLocked)} USDC locked</span>}
        </div>
        <ConnectButton />
      </header>

      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-4xl font-extrabold bg-gradient-to-br from-cyan-400 to-blue-500 bg-clip-text text-transparent">USDC Vault 🔒</h1>
          <p className="text-gray-400 text-sm">Lock your USDC and save on Arc Network</p>
        </div>

        {busy && <div className="text-center text-sm text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Locking..."}</div>}

        <div className="bg-gray-900 border border-cyan-500/20 rounded-2xl p-6 space-y-4 shadow-[0_0_30px_rgba(6,182,212,0.05)]">
          <h2 className="font-semibold text-cyan-400">Create New Vault</h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-gray-500 uppercase tracking-wider">Amount (USDC)</label>
              <input value={amount} onChange={e => setAmount(e.target.value)} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-cyan-500" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-gray-500 uppercase tracking-wider">Lock for (days)</label>
              <input value={days} onChange={e => setDays(e.target.value)} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-cyan-500" />
            </div>
          </div>
          <div className="flex gap-2">
            {["7","30","90","365"].map(d => (
              <button key={d} onClick={() => setDays(d)} className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-all ${days===d?"bg-cyan-500 border-cyan-500 text-black":"bg-gray-800 border-gray-700 text-gray-400 hover:border-cyan-500"}`}>{d}d</button>
            ))}
          </div>
          <div className="space-y-1">
            <label className="text-xs text-gray-500 uppercase tracking-wider">Label (optional)</label>
            <input value={label} onChange={e => setLabel(e.target.value)} placeholder="Emergency fund, vacation..." className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-500" />
          </div>
          <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "lock", args: [BigInt(days||"1"), label], value: parseEther(amount||"0") })} disabled={!isConnected||busy||!amount||!days} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-black hover:opacity-90 disabled:opacity-40 transition-all">
            {!isConnected ? "Connect Wallet" : busy ? "Locking..." : `Lock ${amount} USDC for ${days} days 🔒`}
          </button>
        </div>

        {vaults && vaults.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-widest">My Vaults</h2>
            {vaults.map((v, i) => {
              const unlocked = now >= v.unlockAt;
              return (
                <div key={i} className={`bg-gray-900 border rounded-2xl p-4 space-y-3 ${v.withdrawn?"border-gray-800 opacity-50":unlocked?"border-cyan-500/40":"border-gray-700"}`}>
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-semibold">{v.label || `Vault #${i+1}`}</div>
                      <div className="text-xs text-gray-500">{v.withdrawn?"Withdrawn":unlocked?"Ready to unlock":"Locked"}</div>
                    </div>
                    <span className="font-bold text-cyan-400">{formatEther(v.amount)} USDC</span>
                  </div>
                  {!v.withdrawn && (
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-400">{unlocked?"🔓":"🔒"} <Countdown unlockAt={v.unlockAt} /></span>
                      {unlocked && (
                        <button onClick={() => { const ids = vaultIds ?? []; writeContract({ address: ADDR, abi: ABI, functionName: "unlock", args: [ids[i]] }); }} disabled={busy} className="px-4 py-1.5 bg-cyan-500 text-black text-sm font-bold rounded-xl hover:bg-cyan-400 disabled:opacity-40">{busy?"...":"Withdraw"}</button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {!isConnected && <div className="text-center py-8 border border-dashed border-gray-800 rounded-2xl text-gray-600">Connect wallet to see your vaults</div>}
      </main>

      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">
        Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">Arc Network</a>
      </footer>
    </div>
  );
}
