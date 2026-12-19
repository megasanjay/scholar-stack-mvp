/**
 * The server's explanation when a request failed because of a conflict, such
 * as adding something that already exists. Undefined for any other error.
 */
export const conflictMessage = (error: unknown): string | undefined => {
  const { data, statusCode } = (error ?? {}) as {
    data?: { message?: string };
    statusCode?: number;
  };

  return statusCode === 409 ? data?.message : undefined;
};
