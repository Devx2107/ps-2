import axios from "axios";

type SocketEvent = {
  userId: string;
  event: string;
  data: unknown;
};

/** Sends an authenticated server-to-server event to the Socket.IO bridge. */
export async function emitSocketEvent(payload: SocketEvent) {
  const socketServer = process.env.NEXT_PUBLIC_SOCKET_SERVER;
  const secret = process.env.INTERNAL_EMIT_SECRET;

  if (!socketServer || !secret) {
    throw new Error("Socket bridge configuration is missing");
  }

  return axios.post(`${socketServer}/emit`, payload, {
    headers: { "x-internal-secret": secret },
  });
}
