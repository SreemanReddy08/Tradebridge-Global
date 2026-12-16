/** Opaque, URL-safe random token (refresh tokens, invitations, CSRF). */
export declare function randomToken(bytes?: number): string;
/** Tokens are stored only as SHA-256 digests so a database leak does not leak live tokens. */
export declare function sha256(value: string): string;
export declare function hmacSha256(secret: string, value: string): string;
export declare function safeEqual(a: string, b: string): boolean;
