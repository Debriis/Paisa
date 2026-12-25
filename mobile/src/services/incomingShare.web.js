// Receiving share payloads is not supported in a browser. This stub keeps the
// Transactions screen from calling native-only incoming-share APIs on web.
export function useIncomingShare() {
  return {
    sharedPayloads: [],
    clearSharedPayloads: () => {},
  };
}