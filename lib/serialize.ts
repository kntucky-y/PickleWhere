/**
 * Convert a Mongoose document / lean object into a plain JSON-safe shape
 * (ObjectId → string, Date → ISO string) for sending to client components.
 */
export function serialize<T = any>(doc: unknown): T {
  return JSON.parse(JSON.stringify(doc)) as T;
}
