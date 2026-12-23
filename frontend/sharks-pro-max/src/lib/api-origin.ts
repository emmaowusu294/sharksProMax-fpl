// The real address of the API. Only our server and middleware use this.
// Code in the browser calls /api/... on our own website instead.
export const API_ORIGIN =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:5157";
