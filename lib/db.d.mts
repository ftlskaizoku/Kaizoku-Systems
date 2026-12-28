export const schema:string;
export function ensureSchema():Promise<void>;
export function query(sql:string,params?:unknown[]):Promise<Record<string,any>[]>;
export function close():Promise<void>;
