#!/usr/bin/env node
// One-off migration of the explicitly disclosed wallet to the address the user supplied.
// The key is only read from the existing Actions secret, never logged or persisted.
import { createPublicClient, createWalletClient, encodeFunctionData, http, isAddressEqual } from 'viem';
import { celo } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';

function reportFailure(error) {
  const message = String(error?.shortMessage || error?.message || error || 'Unknown error')
    .replace(/0x[a-fA-F0-9]{8,}/g, '[redacted]')
    .replace(/[\r\n%]/g, ' ')
    .slice(0, 400);
  console.error(`::error::Migration failed: ${message}`);
  process.exitCode = 1;
}
process.on('unhandledRejection', reportFailure);
process.on('uncaughtException', reportFailure);

const source = '0x16461E348972F50A49C5461C17F802e87C35F302';
const destination = '0x384F8377ed2a03030C90E2435f770657F1841597';
const registry = '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432';
const token = '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e';
const id = 10197n;
const stage = process.argv[2];
const rawKey = process.env.AGENT_PRIVATE_KEY;
if (!rawKey) throw new Error('Existing AGENT_PRIVATE_KEY secret is not set.');
const account = privateKeyToAccount(rawKey.startsWith('0x') ? rawKey : `0x${rawKey}`);
if (!isAddressEqual(account.address, source)) throw new Error('Secret is not the original wallet; migration stopped.');
const publicClient = createPublicClient({ chain: celo, transport: http('https://forno.celo.org') });
const wallet = createWalletClient({ account, chain: celo, transport: http('https://forno.celo.org') });
const nftAbi = [
  {type:'function',name:'ownerOf',stateMutability:'view',inputs:[{name:'tokenId',type:'uint256'}],outputs:[{type:'address'}]},
  {type:'function',name:'transferFrom',stateMutability:'nonpayable',inputs:[{name:'from',type:'address'},{name:'to',type:'address'},{name:'tokenId',type:'uint256'}],outputs:[]},
];
const tokenAbi = [
  {type:'function',name:'balanceOf',stateMutability:'view',inputs:[{name:'account',type:'address'}],outputs:[{type:'uint256'}]},
  {type:'function',name:'transfer',stateMutability:'nonpayable',inputs:[{name:'to',type:'address'},{name:'value',type:'uint256'}],outputs:[{type:'bool'}]},
];
async function send(to, data, value = 0n, sweep = false) {
  const gasPrice = await publicClient.getGasPrice();
  // Estimate with a zero-value native transfer for the sweep, then leave a small buffer.
  const estimated = await publicClient.estimateGas({ account, to, data, value });
  const gas = (estimated * 120n + 99n) / 100n;
  const price = (gasPrice * 130n + 99n) / 100n;
  const balance = await publicClient.getBalance({address: source});
  if (sweep) {
    const reserve = 100000000000000n; // 0.0001 CELO retained to account for possible additional fees
    if (balance <= gas * price + reserve) throw new Error('Not enough CELO for safe sweep.');
    value = balance - gas * price - reserve;
  } else if (balance < gas * price + value) throw new Error('Not enough CELO for estimated transaction gas.');
  console.log(`Stage ${stage}: submitting to ${destination}`);
  const hash = await wallet.sendTransaction({ account, to, data, value, gas, gasPrice: price });
  console.log(`Transaction: https://celoscan.io/tx/${hash}`);
  const receipt = await publicClient.waitForTransactionReceipt({hash, timeout: 180_000});
  if (receipt.status !== 'success') throw new Error(`Transaction reverted: ${hash}`);
  console.log('Confirmed');
}
if (stage === 'identity') {
  const owner = await publicClient.readContract({address: registry, abi: nftAbi, functionName:'ownerOf', args:[id]});
  if (isAddressEqual(owner, destination)) console.log('Identity already transferred.');
  else if (!isAddressEqual(owner, source)) throw new Error('Unexpected owner of agent identity.');
  else await send(registry, encodeFunctionData({abi:nftAbi,functionName:'transferFrom',args:[source,destination,id]}));
} else if (stage === 'usdt') {
  const balance = await publicClient.readContract({address:token,abi:tokenAbi,functionName:'balanceOf',args:[source]});
  if (balance === 0n) console.log('No USD₮ remains in original wallet.');
  else {
    await publicClient.simulateContract({account,address:token,abi:tokenAbi,functionName:'transfer',args:[destination,balance]});
    await send(token, encodeFunctionData({abi:tokenAbi,functionName:'transfer',args:[destination,balance]}));
  }
} else if (stage === 'celo') {
  await send(destination, undefined, 0n, true);
} else throw new Error('Expected identity, usdt, or celo stage.');
