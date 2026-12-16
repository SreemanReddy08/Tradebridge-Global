export declare function hashPassword(plain: string): Promise<string>;
export declare function verifyPassword(stored: string, plain: string): Promise<boolean>;
export declare function dummyPasswordHash(): Promise<string>;
