// Keep credentials entirely in memory. No network, logging, or persistence.
export async function inboxKeyHash(key,provider=globalThis.crypto){
 if(!provider?.subtle?.digest)throw Error("Secure key hashing is unavailable on this device.");
 if(typeof key!=="string"||!key||key.length>256)throw Error("Enter a valid inbox key.");
 const bytes=await provider.subtle.digest("SHA-256",new TextEncoder().encode(key));
 return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,"0")).join("");
}
export async function generateInboxKey(provider=globalThis.crypto){
 if(!provider?.getRandomValues||!provider?.subtle?.digest)throw Error("Secure key generation is unavailable on this device.");
 const bytes=provider.getRandomValues(new Uint8Array(32));
 const key=[...bytes].map(b=>b.toString(16).padStart(2,"0")).join("");
 return {key,hash:await inboxKeyHash(key,provider)};
}
