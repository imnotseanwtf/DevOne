// Paseo's Cloudflare relay, from its published package. Setting a PASEO_RELAY_UPSTREAM variable
// would forward all traffic to another server, so this Worker leaves it unset.
export { default, RelayDurableObject } from '@getpaseo/relay/cloudflare';
