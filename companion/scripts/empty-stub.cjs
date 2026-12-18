// Intentionally throw MODULE_NOT_FOUND so ws cleanly falls back to pure-JS mask/unmask
// without ever touching the filesystem for optional native addons in SEA mode.
const err = new Error('Optional native addon disabled in PoC2 SEA bundle');
err.code = 'MODULE_NOT_FOUND';
throw err;
