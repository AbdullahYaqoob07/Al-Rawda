export class ApiError extends Error {
  constructor(
    public code: "offline" | "failed" | "invalid" | "conflict" | "forbidden" | "rate_limited",
    message: string,
    public field?: string,
  ) {
    super(message);
  }
}
